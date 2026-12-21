import { useEffect, useState } from "react";
import { ScanText } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { sha256 } from "@/lib/hcai";
import { Pill, useT } from "./shared";
import tax from "@/assets/loonaangifte.png.asset.json";
import contract from "@/assets/kinderopvang_contract.webp.asset.json";
import payroll from "@/assets/salarisstrook.png.asset.json";

export type DocInfo = { title: string; file: string; fields: [string, string][] };

export function DocViewer({ doc, onClose }: { doc: DocInfo | null; onClose: () => void }) {
  const T = useT();
  const [hash, setHash] = useState("");
  const [scan, setScan] = useState(0);
  useEffect(() => {
    if (!doc) return;
    let active = true; setScan(0); setHash(""); sha256(doc.file + doc.fields.join()).then((h) => { if (active) setHash(h); });
    const t = setInterval(() => setScan((x) => (x >= doc.fields.length ? x : x + 1)), 350);
    return () => { active = false; clearInterval(t); };
  }, [doc]);
  return (
    <Dialog open={!!doc} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92vh] max-w-4xl overflow-y-auto">
        <DialogTitle className="flex items-center gap-2"><ScanText className="h-5 w-5 text-primary" />{doc?.title} <span className="font-mono text-xs text-muted-foreground">{doc?.file}</span></DialogTitle>
        {doc && (
          <div className="grid gap-5 md:grid-cols-[1fr_280px]">
            <div className="space-y-2">
              <Pill tone={1}>{T("DEMO / SIMULATION", "DEMO / SIMULATIE")}</Pill>
              <img src={doc.file.includes("contract") ? contract.url : doc.file.includes("loonstrook") ? payroll.url : tax.url} alt={doc.title} className="h-auto max-h-[65vh] w-full rounded border bg-card object-contain" />
              <p className="text-xs text-muted-foreground">{T("Supplied example template. Values alongside it are synthetic scenario metadata, not extracted from this image.", "Aangeleverd voorbeeldsjabloon. Waarden ernaast zijn synthetische scenariometadata, niet uit deze afbeelding gelezen.")}</p>
            </div>
            <aside className="space-y-3 text-sm">
              <div className="rounded-lg border bg-surface p-3">
                <div className="mb-1 text-xs font-bold text-primary">{T("Sample OCR metadata", "Voorbeeld-OCR-metagegevens")}</div>
                <div className="font-mono text-xs tabular-nums">{Math.min(scan, doc.fields.length)}/{doc.fields.length} {T("fields", "velden")} · {T("confidence", "betrouwbaarheid")} 99.2%</div>
              </div>
              <dl className="space-y-2 text-xs">{doc.fields.map(([k, v], i) => <div key={k} className={i < scan ? "rounded border border-success/30 bg-success-soft p-2" : "rounded border p-2"}><dt className="text-muted-foreground">{k}</dt><dd className="font-mono font-semibold">{v}</dd></div>)}</dl>
              <p className="rounded border bg-surface p-2 text-xs">{doc.file.includes("contract") ? T("Hourly rate: €9.12 (sample value). Contract duration: 01-01–31-12-2026.", "Uurtarief: €9,12 (voorbeeldwaarde). Contractduur: 01-01–31-12-2026.") : doc.file.includes("loonstrook") ? T("Gross/net comparison: different amounts are expected because of deductions; a mismatch alone is not fraud.", "Bruto/nettovergelijking: verschillende bedragen zijn normaal door inhoudingen; een verschil alleen is geen fraude.") : T("Loonaangifte / income-tax evidence: sample employer template; not a verified tax return.", "Loonaangifte / inkomstenbelasting: werkgeversvoorbeeld; geen geverifieerde belastingaangifte.")}</p>
              <div className="rounded-lg border bg-surface p-3">
                <div className="mb-1 text-xs font-bold text-primary">SHA-256</div>
                <div className="break-all font-mono text-[11px]">{hash}</div>
              </div>
              <p className="text-xs text-muted-foreground">{T("Only document contents are read. No photo, nationality or origin data is extracted.", "Alleen de inhoud wordt gelezen. Er worden geen foto-, nationaliteits- of herkomstgegevens geëxtraheerd.")}</p>
            </aside>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
