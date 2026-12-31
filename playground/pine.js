meadow.addTree("pine", (size, seed, kit) => {
  const tree = new kit.Group();
  const trunk = new kit.CylinderGeometry(0.04, 0.06, 0.4, 6);
  const wood = new kit.Mesh(trunk, kit.mat("#5b3a22"));
  wood.position.y = 0.2;

  const crown = new kit.Group(); // sways in the wind
  for (let i = 0; i < 3; i++) {
    const cone = new kit.ConeGeometry(0.34 - i * 0.08, 0.5, 7);
    const tier = new kit.Mesh(cone, kit.mat("#2c5f30"));
    tier.position.y = 0.55 + i * 0.28;
    tier.rotation.y = seed + i;
    crown.add(kit.shadowy(tier));
  }
  tree.add(wood, crown);
  tree.scale.setScalar(size);
  return { tree, crown };
});

meadow("#wood", { trees: "many", tune: { kinds: ["pine"] } });
