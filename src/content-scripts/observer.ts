import {
  MUTATION_DEBOUNCE_MIN_MS,
  MUTATION_DEBOUNCE_MAX_MS,
} from "@shared/constants.ts";

function randomDelay(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

/**
 * MutationObserver with randomized debounce to avoid detectable patterns.
 * Each callback fires after a random delay within the configured range.
 */
export function setupMutationObserver(
  targets: Node[],
  onMutation: () => void
): MutationObserver {
  let timer: ReturnType<typeof setTimeout> | null = null;

  const observer = new MutationObserver(() => {
    if (timer) clearTimeout(timer);
    const delay = randomDelay(MUTATION_DEBOUNCE_MIN_MS, MUTATION_DEBOUNCE_MAX_MS);
    timer = setTimeout(onMutation, delay);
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
