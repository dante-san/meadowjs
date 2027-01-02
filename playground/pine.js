meadow.make("pine", (pine, n) => {
  pine.cylinder(0.05, 0.4).color("#5b3a22");

  const crown = pine.group().sway(); // in the wind
  for (let i = 0; i < 3; i++) {
    crown.cone(0.34 - i * 0.08, 0.5)
      .up(0.3 + i * 0.28)
      .turn(n * 50 + i * 30)
      .color("#2c5f30");
  }
}, { as: "tree" });

const wood = meadow("#wood", {
  trees: "many",
  tune: { kinds: ["pine"] },
});
wood.find("cows").on("click", (cow) => cow.jump());
