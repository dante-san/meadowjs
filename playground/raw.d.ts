declare module "*?raw" {
  const text: string;
  export default text;
}
/** The first step of each guide ("1. Load the script"), as HTML. */
declare module "virtual:first-steps" {
  const steps: Record<"wordpress" | "magento" | "drupal" | "laravel", string>;
  export default steps;
}
