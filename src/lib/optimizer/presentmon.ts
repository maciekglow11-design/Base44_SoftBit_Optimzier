export interface FrameMetrics {
  process: string;
  frames: number;
  durationSec: number;
  fps: number;
  low1: number;
  frameMs: number;
  p99Ms: number;
}
export function parseFrameCapture(text: string): FrameMetrics {
  const lines = text
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .filter(Boolean);
  const csv = (line: string): string[] => {
    const out: string[] = [];
    let value = "",
      inside = false;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (c === '"') {
        if (inside && line[i + 1] === '"') {
          value += '"';
          i++;
        } else inside = !inside;
      } else if (c === "," && !inside) {
        out.push(value.trim());
        value = "";
      } else value += c ?? "";
    }
    out.push(value.trim());
    return out;
  };
  const headers = csv(lines[0] ?? "");
  const column = headers.findIndex((h) =>
    ["MsBetweenPresents", "msBetweenPresents", "FrameTime", "CPUFrameTime"].includes(h),
  );
  const processColumn = headers.findIndex((h) => ["Application", "ProcessName"].includes(h));
  if (column < 0) throw new Error("Missing PresentMon frame-time column.");
  const groups = new Map<string, number[]>();
  for (const line of lines.slice(1)) {
    const row = csv(line),
      ms = Number(row[column]),
      name = processColumn >= 0 ? (row[processColumn] ?? "capture") : "capture";
    if (Number.isFinite(ms) && ms > 0 && ms < 10000) {
      const data = groups.get(name) ?? [];
      data.push(ms);
      groups.set(name, data);
    }
  }
  if (groups.size !== 1)
    throw new Error("Capture must contain exactly one game. Filter PresentMon by process.");
  const entry = [...groups.entries()][0];
  if (!entry) throw new Error("No frame data.");
  const [process, frames] = entry;
  if (frames.length < 60) throw new Error("At least 60 valid frames required.");
  const sum = frames.reduce((a, b) => a + b, 0),
    slow = [...frames].sort((a, b) => b - a),
    tail = slow.slice(0, Math.max(1, Math.ceil(frames.length * 0.01)));
  return {
    process,
    frames: frames.length,
    durationSec: sum / 1000,
    fps: (1000 * frames.length) / sum,
    low1: 1000 / (tail.reduce((a, b) => a + b, 0) / tail.length),
    frameMs: sum / frames.length,
    p99Ms: slow[Math.max(0, Math.ceil(frames.length * 0.01) - 1)] ?? 0,
  };
}
export function compareCaptures(before: FrameMetrics, after: FrameMetrics): number | null {
  if (before.process.toLowerCase() !== after.process.toLowerCase() || before.fps <= 0) return null;
  return (after.fps / before.fps - 1) * 100;
}
