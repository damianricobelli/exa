export default function moveFocus(step: -1 | 1) {
  const active = document.activeElement;
  if (!active?.matches(selector)) return false;
  const { left, top, width } = active.getBoundingClientRect();
  const elements = document.querySelectorAll<HTMLElement>(selector);
  let next: undefined | { distance: number; element: HTMLElement };
  for (let index = 0; index < elements.length; index++) {
    const element = elements.item(index);
    const box = element.getBoundingClientRect();
    const distance = (box.top - top) * step;
    if (Math.abs(box.left - left) > 2 || Math.abs(box.width - width) > 2 || distance <= 0) continue;
    if (!next || distance < next.distance) next = { distance, element };
  }
  if (!next) return false;
  next.element.focus();
  next.element.scrollIntoView({ block: "nearest" });
  return true;
}

const selector = "button, a, [role=button]";
