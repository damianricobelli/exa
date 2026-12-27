let current: Element | null = null;

export default function trigger() {
  return current;
}

if (typeof document !== "undefined") {
  for (const type of ["pointerdown", "keydown"]) document.addEventListener(type, track, true);
}

function track({ target }: Event) {
  current = target instanceof Element ? target.closest("button, a, input, [role]") : null;
}
