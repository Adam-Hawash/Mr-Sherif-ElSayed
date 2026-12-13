export var VIDEO_OPENED_EVENT = "mg_video_opened";
export var VIDEO_CLOSED_EVENT = "mg_video_closed";
export function notifyVideoOpened() {
  try {
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent(VIDEO_OPENED_EVENT));
    }
  } catch (e) {
  }
}
export function notifyVideoClosed() {
  try {
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent(VIDEO_CLOSED_EVENT));
    }
  } catch (e) {
  }
}
export var GUARD_COUNTDOWN_KEY = "guard_countdown_seconds";
export var GUARD_COUNTDOWN_DEFAULT = 8;
