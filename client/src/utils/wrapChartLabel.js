// Keep ticks within two lines. The SVG title and tooltip retain the full name.
export function wrapChartLabel(label, limit) {
  const words = label.trim().split(/\s+/);
  const lines = [words.shift()];
  for (const word of words) {
    const candidate = `${lines[0]} ${word}`;
    if (lines.length === 1 && candidate.length <= limit) {
      lines[0] = candidate;
    } else {
      lines[1] = lines[1] ? `${lines[1]} ${word}` : word;
    }
  }
  return lines.map((line) => line.length > limit ? `${line.slice(0, limit - 1)}…` : line);
}
