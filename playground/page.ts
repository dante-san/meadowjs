// What every page of the website does

/** The visitor's own time of day. */
const hour = new Date().getHours();
export const now = hour < 5 || hour >= 20 ? "night" : hour < 9 ? "dawn" : hour < 17 ? "day" : "dusk";

/** Buttons with data-copy copy the code with that id, or the code beside them. */
export function copyButtons() {
  document.querySelectorAll<HTMLButtonElement>("[data-copy]").forEach((b) =>
    b.addEventListener("click", async () => {
      const code = b.dataset.copy ? document.getElementById(b.dataset.copy) : b.parentElement!.querySelector("pre");
      await navigator.clipboard.writeText(code!.textContent!);
      const was = b.textContent;
      b.textContent = "Copied";
      setTimeout(() => (b.textContent = was), 1500);
    }),
  );
}
