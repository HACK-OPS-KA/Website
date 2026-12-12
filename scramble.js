// Decode effect for short pixel-font labels (the OP00N on the "next op" ticket): every few seconds the characters
// scramble through random glyphs and settle back left to right; the last character (the unknown N) flickers longest.
// Usage: <span data-scramble>OP00N</span>. Press Start 2P is monospaced, so the label never changes width.
// Screen readers get the real text via aria-label; reduced motion keeps the plain text.
const GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#/";
const STEP_MS = 55; // how often a scrambling character changes
const SETTLE_MS = 110; // delay between characters settling, left to right
const LAST_EXTRA_MS = 650; // extra flicker for the last character
const PAUSE_MS = 3600; // rest between runs

const random = () => GLYPHS[Math.floor(Math.random() * GLYPHS.length)];

function mount(el) {
  const text = el.textContent;
  el.setAttribute("aria-label", text);
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const shown = document.createElement("span");
  shown.setAttribute("aria-hidden", "true");
  shown.textContent = text;
  el.replaceChildren(shown);

  const settleAt = [...text].map((_, i) => 250 + i * SETTLE_MS + (i === text.length - 1 ? LAST_EXTRA_MS : 0));
  const run = () => {
    const start = performance.now();
    const timer = setInterval(() => {
      const t = performance.now() - start;
      shown.textContent = [...text].map((ch, i) => (t >= settleAt[i] ? ch : random())).join("");
      if (t >= settleAt[settleAt.length - 1]) {
        clearInterval(timer);
        shown.textContent = text;
        setTimeout(run, PAUSE_MS);
      }
    }, STEP_MS);
  };
  setTimeout(run, 1200);
}

document.querySelectorAll("[data-scramble]").forEach(mount);
