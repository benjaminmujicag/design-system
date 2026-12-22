import { onMounted, onBeforeUnmount, ref } from "vue";

// Mounts DS behaviors (dialog, combo, toast) on a root element; destroys on unmount.
export function useDs() {
  const root = ref(null);
  let handle;
  onMounted(() => { handle = globalThis.DS.mount(root.value); });
  onBeforeUnmount(() => handle && handle.destroy());
  return {
    root,
    refresh: () => handle?.refresh(),
    toast: (text) => globalThis.DS.toast(text),
    saved: (el) => globalThis.DS.saved(el),
    tone: (value, spec) => globalThis.DS.tone(value, spec)
  };
}

// Re-themes a chart when data-theme/data-brand change. Returns the cleanup function.
export function watchChartTheme(el, apply) {
  return globalThis.DSCharts.watch(el, apply);
}
