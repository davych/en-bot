// Fisher–Yates on a copy so the source catalog stays in notebook order.
export function shuffled(items, avoidFirst) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  if (result.length > 1 && result[0] === avoidFirst) {
    const next = 1 + Math.floor(Math.random() * (result.length - 1));
    [result[0], result[next]] = [result[next], result[0]];
  }
  return result;
}
