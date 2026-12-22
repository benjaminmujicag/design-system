import { h, onBeforeUnmount, onMounted, ref, watch } from "vue";

// One approved chart. <DsChart type="columnas" :spec="{ name, labels, data }" />
// Needs echarts, ds-kit.js and ds-kit.css (or ds-bi.*) loaded once in main.js; see recipes/vue-mount.md.
export default {
  name: "DsChart",
  props: { type: { type: String, required: true }, spec: { type: Object, required: true } },
  setup(props) {
    const el = ref(null);
    let chart, keys = [];
    // A key removed from the spec goes back to its default.
    const whole = spec => { const gone = keys.filter(k => !(k in spec)); keys = Object.keys(spec); return { ...Object.fromEntries(gone.map(k => [k, undefined])), ...spec }; };
    const start = () => { keys = Object.keys(props.spec); chart?.destroy(); chart = globalThis.ChartKit.mount(el.value, props.type, props.spec); };
    onMounted(start);
    // Same instance on every filter change, so the transition is kept.
    watch(() => props.spec, spec => chart?.update(whole(spec)), { deep: true });
    watch(() => props.type, start);
    onBeforeUnmount(() => chart?.destroy());
    return () => h("div", { ref: el });
  }
};
