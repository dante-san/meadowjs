// What every page of the website does

/** The visitor's own time of day. */
const hour = new Date().getHours();
export const now: string = hour < 5 || hour >= 20 ? "night" : hour < 9 ? "dawn" : hour < 17 ? "day" : "dusk";

/** Copies the text, and says so on the button for a moment. */
export async function copy(button: HTMLElement, text: string) {
  await navigator.clipboard.writeText(text);
  button.dataset.was ??= button.textContent!;
  button.textContent = "Copied";
  setTimeout(() => (button.textContent = button.dataset.was!), 1500);
}
/** Buttons with data-copy copy the code with that id, or the code beside them. */
export const copyButtons = () =>
  document.addEventListener("click", (e) => {
    const button = (e.target as Element).closest<HTMLButtonElement>("[data-copy]");
    if (!button) return;
    const code = button.dataset.copy ? document.getElementById(button.dataset.copy) : button.parentElement!.querySelector("pre");
    void copy(button, code!.textContent!);
  });

/** One group of choices, as radio buttons. Gives back a function that marks the chosen one. */
export function group<T>(at: HTMLElement, name: string, choices: [value: T, label: string][], chosen: () => T, pick: (v: T) => void) {
  const inputs = choices.map(([value, text]) => {
    const label = document.createElement("label");
    label.className = "pick";
    const input = Object.assign(document.createElement("input"), { type: "radio", name, value: String(value) });
    input.addEventListener("change", () => pick(value));
    label.append(input, text);
    at.append(label);
    return input;
  });
  return () => inputs.forEach((input, i) => (input.checked = choices[i][0] === chosen()));
}
