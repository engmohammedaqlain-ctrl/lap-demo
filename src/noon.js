/**
 * noon.js — تشغيل المختبر داخل تطبيق نون (بناء `npm run build:noon`).
 *
 * داخل نون لا شبكة إطلاقاً: الملفات كلها في التطبيق، وبنفوش يرد من ذاكرته المحفوظة.
 * نون يمرّر في الرابط رقم الطالب واسمه الأول (?student=…&name=…) ولا يغادران الجهاز.
 */
export const IN_NOON = import.meta.env.MODE === "noon";

const params = IN_NOON ? new URLSearchParams(window.location.search) : null;

/** يفصل ذاكرة بنفوش بين الإخوة على الجوال نفسه. */
export const studentKey = (params?.get("student") || "").replace(/[^\w-]/g, "").slice(0, 64);
export const studentName = (params?.get("name") || "").replace(/[^\p{L}\s]/gu, "").trim().slice(0, 20);

/** يغلق المختبر ويرجع لنون (الجسر من LabActivity.kt). */
export function exitLab() {
  try {
    window.NoonLab?.exit();
  } catch {
    /* خارج التطبيق */
  }
}

/**
 * زر الرجوع في الجوال (تستدعيه LabActivity.kt): يغلق المفتوح أولاً — محادثة بنفوش أو
 * نافذة الشرح أو الإعدادات — ثم يخرج من التجربة إلى القائمة.
 * يُرجع false إن لم يبقَ ما يُغلق، فيخرج نون من المختبر.
 */
function goBack() {
  const close = document.querySelector(
    ".bf-panel .bf-head .bf-icon:last-child, .help-overlay:not([hidden]) .help-close, .cl-help-close"
  );
  if (close) {
    close.click();
    return true;
  }
  if (window.location.hash.replace(/^#\/?/, "")) {
    window.location.hash = "";
    return true;
  }
  return false;
}
if (IN_NOON) window.labBack = goBack;
