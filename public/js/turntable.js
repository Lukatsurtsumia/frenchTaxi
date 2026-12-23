/* ==========================================================================
   Noir Azur — turning cars on phones
   Phones show pre-rendered pictures of the 3D cars instead of running WebGL.
   The pictures are ordinary page content, so the browser scrolls them together
   with the text, and old phones have no 3D to compute.
   Made by tools/render-turntables.mjs; markup in app/views/partials/turntable.php.
   ========================================================================== */

/** Wire up one .turntable element. Returns { load, turnTo }. Until load() finishes, the first picture stays up. */
export function createTurntable(el) {
  const { src, frames } = el.dataset;
  const canvas = el.querySelector('canvas'), ctx = canvas.getContext('2d');
  const last = +frames - 1;
  let images = null;
  let shown = 0, goal = 0, turning = false;

  async function load() {
    if (images || navigator.connection?.saveData) return;
    images = [];
    const all = Array.from({ length: last + 1 }, (_, i) => {
      const img = new Image();
      img.src = src.replace('{n}', String(i).padStart(2, '0'));
      return img;
    });
    try {
      await Promise.all(all.map((img) => new Promise((ok, no) => { img.onload = ok; img.onerror = no; })));
    } catch { images = null; return; }       // offline half-way: keep the first picture, allow a retry
    images = all;
    turn();
  }

  /** Move one picture per screen frame, so a jump in scroll position is still a smooth turn */
  async function turn() {
    if (turning || !images?.length) return;
    turning = true;
    while (shown !== goal) {
      const next = shown + Math.sign(goal - shown);
      await images[next].decode().catch(() => {});   // decode off the main thread
      ctx.drawImage(images[next], 0, 0, canvas.width, canvas.height);
      shown = next;
      await new Promise(requestAnimationFrame);
    }
    turning = false;
  }

  return {
    load,
    turnTo(progress) { goal = Math.round(Math.min(1, Math.max(0, progress)) * last); turn(); },
  };
}
