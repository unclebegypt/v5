export function bindCoin(
  button: HTMLButtonElement,
  token: HTMLElement,
  paused: () => boolean,
) {
  let turns = 0;
  let grab: { id: number; x: number; width: number } | undefined;
  let dragged = false;
  const angle = (n: number) =>
    token.style.setProperty("--turn", n * 180 + "deg");
  function settle(n: number) {
    turns = n;
    token.classList.remove("turning");
    button.classList.remove("held");
    angle(n);
    button.setAttribute("aria-pressed", String(n % 2 !== 0));
  }
  function rest() {
    token.style.removeProperty("--pitch");
    token.style.removeProperty("--yaw");
    token.style.removeProperty("--shine");
  }
  button.onpointerdown = (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    dragged = false;
    grab = {
      id: e.pointerId,
      x: e.clientX,
      width: button.getBoundingClientRect().width,
    };
    button.setPointerCapture(e.pointerId);
    button.classList.add("held");
  };
  button.onpointermove = (e) => {
    if (!e.isPrimary) return;
    if (grab) {
      const dx = e.clientX - grab.x;
      if (Math.abs(dx) < 6 && !dragged) return;
      dragged = true;
      if (!paused()) {
        token.classList.add("turning");
        token.style.setProperty("--pitch", "22deg");
        token.style.setProperty("--yaw", "0deg");
        angle(turns + Math.max(-1, Math.min(1, dx / (grab.width * 0.63))));
      }
    } else if (e.pointerType !== "touch" && !paused()) {
      const r = button.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5,
        y = (e.clientY - r.top) / r.height - 0.5;
      token.style.setProperty("--yaw", x * 27 + "deg");
      token.style.setProperty("--pitch", 12 - y * 20 + "deg");
      token.style.setProperty("--shine", 50 - x * 100 + "%");
    }
  };
  button.onpointerleave = () => {
    if (!grab) rest();
  };
  button.onpointerup = (e) => {
    if (e.pointerId !== grab?.id) return;
    const dx = e.clientX - grab.x;
    const flip = dragged && Math.abs(dx) > grab.width * 0.17;
    grab = undefined;
    rest();
    settle(turns + (flip ? Math.sign(dx) : 0));
  };
  button.onlostpointercapture = () => {
    if (grab) {
      grab = undefined;
      rest();
      settle(turns);
    }
  };
  button.onclick = (e) => {
    if (e.detail && dragged) return;
    rest();
    settle(turns + (paused() ? 1 : 3));
  };
  button.onkeydown = (e) => {
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      rest();
      settle(turns + (e.key === "ArrowLeft" ? -1 : 1));
    }
  };
}
