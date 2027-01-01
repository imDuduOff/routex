export function createScenario() {
  const rivers = [];
  for (let y = 0; y <= 20; y++) rivers.push({ x: 24, y });
  for (let x = 30; x < 48; x++) rivers.push({ x, y: 15 });
  return {
    rivers,
    providers: [{ x: 4, y: 4 }, { x: 4, y: 24 }],
    receivers: [{ x: 40, y: 4 }, { x: 40, y: 24 }],
    money: 500
  };
}
