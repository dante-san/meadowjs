export const readMood = () => {
  const css = getComputedStyle(document.documentElement);
  const v = (name, fallback) => css.getPropertyValue(name).trim() || fallback;
  return {
    sky: v("--sky-2", "#fcd9a4"),
    horizon: v("--sky-3", "#fbd0b0"),
    sun: v("--sun-mid", "#fde68a"),
    night: Number(v("--stars", "0")) > 0.5,
  };
};
