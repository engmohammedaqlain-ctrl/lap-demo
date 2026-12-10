/**
 * quality.js — يخفّف الرسم على الجوال البطيء، ولا يمسّ السريع.
 *
 * نقيس زمن الإطارات أثناء التجربة، وإن كان الجهاز بطيئاً طبّقنا خطوة تخفيف ثم قسنا:
 * إطفاء ظلال الـ canvas أولاً (أثقل ما فيها، ولا تكاد تُلاحظ)، ثم الدقة من 2× إلى 1.5 ثم 1.
 * خطوةٌ لم تفد تُلغى: الشكل أولى، والبطء ليس منها (أو الشاشة نفسها 30 إطاراً).
 */
const WINDOW = 60; // إطارات القياس الواحد
const SLOW_MS = 22; // أبطأ من ~45 إطاراً بالثانية
const GAIN = 0.92; // الخطوة المفيدة توفّر 8% من زمن الإطار على الأقل
const WARMUP_MS = 1200; // بناء المشهد وخاماته أول ما يفتح أو بعد خطوة

let maxDpr = 2;
let shadows = true;
let step = 0;
let settled = false;
const subs = new Set();

/** دقة الـ canvas الحالية (بدل devicePixelRatio مباشرة). */
export const canvasDpr = () => Math.min(window.devicePixelRatio || 1, maxDpr);

/** يُستدعى عند تغيّر الدقة؛ يُرجع إلغاء الاشتراك. */
export function onQuality(fn) {
  subs.add(fn);
  return () => subs.delete(fn);
}

function setDpr(v) {
  maxDpr = v;
  subs.forEach((f) => f());
}

/* ظلٌّ بلا لون لا يُرسم: نتجاهل shadowColor فيبقى شفافاً في كل المشاهد */
let patched = false;
function setShadows(on) {
  shadows = on;
  if (patched) return;
  patched = true;
  const proto = CanvasRenderingContext2D.prototype;
  const d = Object.getOwnPropertyDescriptor(proto, "shadowColor");
  Object.defineProperty(proto, "shadowColor", {
    ...d,
    set(v) {
      d.set.call(this, shadows ? v : "transparent");
    },
  });
}

const STEPS = [
  { on: () => setShadows(false), off: () => setShadows(true) },
  { on: () => setDpr(1.5), off: () => setDpr(2), dpr: 1.5 },
  { on: () => setDpr(1), off: () => setDpr(1.5), dpr: 1 },
];

/** يراقب الإطارات ما دامت تجربة مفتوحة؛ يُرجع دالة الإيقاف. */
export function watchQuality() {
  if (settled || !window.matchMedia?.("(pointer: coarse)").matches) return () => {};
  let raf = 0;
  let last = performance.now();
  let skipUntil = last + WARMUP_MS;
  let times = [];
  let slowRuns = 0; // بطء عابر (فتح المشهد مثلاً) لا يكفي: قياسان متتاليان
  let before = 0; // متوسط الإطار قبل آخر خطوة، 0 = لا خطوة قيد التقييم

  function measured(avg) {
    if (before && avg > before * GAIN) {
      const s = STEPS[step - 1];
      s.off();
      // الدقة الأقل لم تفد، فالأقل منها لن تفيد
      if (s.dpr) step = STEPS.length;
      avg = before;
    }
    before = 0;
    slowRuns = avg > SLOW_MS ? slowRuns + 1 : 0;
    if (slowRuns < 2) return;
    slowRuns = 0;
    while (step < STEPS.length && STEPS[step].dpr >= (window.devicePixelRatio || 1)) step++;
    if (step >= STEPS.length) {
      settled = true;
      return;
    }
    before = avg;
    STEPS[step++].on();
    skipUntil = performance.now() + WARMUP_MS;
  }

  function frame(now) {
    const dt = now - last;
    last = now;
    // فجوة طويلة = التطبيق كان بالخلفية أو تحميل، لا بطء رسم
    if (now > skipUntil && dt < 250) {
      times.push(dt);
      if (times.length >= WINDOW) {
        const avg = times.reduce((a, b) => a + b, 0) / times.length;
        times = [];
        measured(avg);
      }
    } else times = [];
    if (!settled) raf = requestAnimationFrame(frame);
  }
  raf = requestAnimationFrame(frame);
  return () => cancelAnimationFrame(raf);
}
