/** Builds a 16:9 SVG slide with a horizontal bar chart and triggers a download. */
export function downloadSlide(name: string, title: string, rows: { label: string; value: number; max: number; text: string; color?: string }[], note: string) {
  const styles = getComputedStyle(document.documentElement);
  const token = (name: string) => styles.getPropertyValue("--" + name).trim();
  const W = 1280, H = 720, x0 = 360, bw = 760;
  const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  const bars = rows.map((r, i) => {
    const y = 170 + i * 80, w = Math.max(2, (r.value / r.max) * bw);
    return `<text x="60" y="${y + 32}" font-size="24" fill="${token("foreground")}">${esc(r.label)}</text><rect x="${x0}" y="${y}" width="${bw}" height="48" fill="${token("muted")}"/><rect x="${x0}" y="${y}" width="${w}" height="48" fill="${token(r.color ?? "primary")}"/><text x="${x0 + bw + 16}" y="${y + 32}" font-size="24" font-weight="700" fill="${token("foreground")}">${esc(r.text)}</text>`;
  }).join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="Arial, sans-serif"><rect width="${W}" height="${H}" fill="${token("card")}"/><rect width="${W}" height="16" fill="${token("primary")}"/><text x="60" y="100" font-size="40" font-weight="700" fill="${token("primary")}">${esc(title)}</text>${bars}<text x="60" y="${H - 80}" font-size="20" fill="${token("muted-foreground")}">${esc(note)}</text><text x="${W - 60}" y="${H - 50}" font-size="18" text-anchor="end" fill="${token("muted-foreground")}">CP70070O</text></svg>`;
  const u = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  const a = document.createElement("a"); a.href = u; a.download = name + ".svg"; a.click(); URL.revokeObjectURL(u);
}
export function downloadText(name: string, text: string, type = "text/csv") {
  const u = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a"); a.href = u; a.download = name; a.click(); URL.revokeObjectURL(u);
}
