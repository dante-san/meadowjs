// The sky's colours for each time of day
export interface MoodColors {
  sky: [string, string, string];
  sun: string;
  night?: boolean;
}

export const MOODS = {
  dawn: { sky: ["#fde7b0", "#fcd9a4", "#fbd0b0"], sun: "#fde68a" },
  day: { sky: ["#a9d8f5", "#cdeaf6", "#f2f7e8"], sun: "#fff3b8" },
  dusk: { sky: ["#f6b98f", "#f09a86", "#d9829a"], sun: "#fb923c" },
  night: { sky: ["#141a3c", "#232a5a", "#43407c"], sun: "#c7d2fe", night: true },
} satisfies Record<string, MoodColors>;
