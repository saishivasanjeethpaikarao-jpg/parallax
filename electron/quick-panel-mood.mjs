// The panel's eyes read the same state the island and the dock already show, so a glance at the notch says what the
// bot is doing. AmbientStatus comes from src/ambient/types.ts; the groups follow moodForState in src/components/BotFace.tsx.

/** Statuses that read as work in progress. "talking" exists only in the ambient summary (a reply streaming); the app's
 * own state list calls that "streaming", so it is mapped here rather than looked up in the face's sets. */
export const WORKING_STATUSES = Object.freeze(["thinking", "talking", "working"]);
/** The ambient-only statuses: they have no entry in the face's own state lists. */
export const AMBIENT_ONLY_STATUSES = Object.freeze(["talking"]);
/** Statuses that read as the bot waiting on the person. */
export const WAITING_STATUSES = Object.freeze(["needs-you", "error"]);
/** Statuses that read as a finished, good turn. */
export const HAPPY_STATUSES = Object.freeze(["done"]);

export const MOODS = Object.freeze(["idle", "working", "waiting", "happy", "tired", "annoyed", "asleep"]);

/** A bot that has been idle this long has gone to sleep: closed eyes, and any input wakes it. */
export const ASLEEP_AFTER_MS = 10 * 60_000;
/** A turn that has run this long leaves it tired rather than briskly working. */
export const TIRED_AFTER_MS = 45 * 60_000;

/** The one word beside the eyes: what it is doing, not what it is. */
export function activityWord(status) {
  switch (status) {
    case "thinking": return "Thinking";
    case "talking": return "Replying";
    case "working": return "Working";
    case "needs-you": return "Needs you";
    case "error": return "Failed";
    case "done": return "Done";
    default: return "";
  }
}

export function moodForAmbientStatus(status) {
  if (WORKING_STATUSES.includes(status)) return "working";
  if (WAITING_STATUSES.includes(status)) return "waiting";
  if (HAPPY_STATUSES.includes(status)) return "happy";
  return "idle";
}

/** The mood the face wears: the status first, then how long it has held. A failure reads as annoyed rather than as the
 * person being needed, a long turn reads as tired, and a long idle reads as asleep. */
export function moodForBot(bot, { now = Date.now(), idleForMs = 0 } = {}) {
  const status = typeof bot?.status === "string" ? bot.status : "idle";
  if (status === "error") return "annoyed";
  if (status === "needs-you") return "waiting";
  if (status === "done") return "happy";
  if (WORKING_STATUSES.includes(status)) {
    const running = Number.isFinite(bot?.since) ? now - bot.since : 0;
    return running >= TIRED_AFTER_MS ? "tired" : "working";
  }
  return idleForMs >= ASLEEP_AFTER_MS ? "asleep" : "idle";
}

/** The first bot in the summary is the one the notch speaks for. Nothing published yet reads as idle. */
export function quickPanelMood(snapshot, { now = Date.now(), idleForMs = 0 } = {}) {
  const bot = Array.isArray(snapshot?.bots) ? snapshot.bots[0] : null;
  if (!bot || typeof bot.status !== "string") {
    return { mood: idleForMs >= ASLEEP_AFTER_MS ? "asleep" : "idle", activity: "", name: "" };
  }
  return {
    mood: moodForBot(bot, { now, idleForMs }),
    activity: activityWord(bot.status),
    name: typeof bot.name === "string" ? bot.name.slice(0, 60) : "",
  };
}
