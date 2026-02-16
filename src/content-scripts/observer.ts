import { MUTATION_DEBOUNCE_MS } from "@shared/constants.ts";

export function setupMutationObserver(
  targets: Node[],
  onMutation: () => void,
  debounceMs: number = MUTATION_DEBOUNCE_MS
): MutationObserver {
  let timer: ReturnType<typeof setTimeout> | null = null;

  const observer = new MutationObserver(() => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(onMutation, debounceMs);
  });

  for (const target of targets) {
    observer.observe(target, {
      childList: true,
      subtree: true,
      characterData: true,
    });
  }

  return observer;
}
