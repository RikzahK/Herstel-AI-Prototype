import { useState } from "react";
import { Gavel } from "lucide-react";
import { cn } from "@/lib/utils";
import { Btn, useT } from "./shared";
import { BEZWAAR_GROUNDS as GROUNDS } from "@/lib/hcai";


export function BezwaarWizard({ id, amt, onFile }: { id: string; amt: number; onFile: (grounds: string[], note: string) => void }) {
  const T = useT();
  const [step, setStep] = useState(0);
  const [sel, setSel] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const letter = `${T("Objection (Bezwaar) under Art. 6:5 Awb", "Bezwaarschrift op grond van art. 6:5 Awb")}\n${T("Dossier", "Dossier")}: CASE #${id}\n\n${T("I object to the decision on my childcare allowance on the following grounds:", "Ik maak bezwaar tegen het besluit over mijn kinderopvangtoeslag op de volgende gronden:")}\n${GROUNDS.filter((g) => sel.includes(g[0])).map((g, i) => `${i + 1}. ${T("Art.", "Art.")} ${g[0]} Awb: ${T(g[1], g[2])}`).join("\n")}${note ? "\n\n" + note : ""}\n\n${T(`I request that recovery and any reduction are paused and that the €${amt}/month is still paid until my objection is decided.`, `Ik verzoek terugvordering en elke verlaging te pauzeren en de €${amt}/maand door te betalen totdat op mijn bezwaar is beslist.`)}`;
  const steps = [T("Grounds", "Gronden"), T("Explain", "Toelichting"), T("Review", "Controleren")];
  return (
    <div>
      <ol className="mb-4 flex gap-2 text-xs font-semibold">
        {steps.map((t, i) => <li key={t} className={cn("flex-1 rounded-md border-b-4 px-2 py-1.5", i <= step ? "border-digid text-foreground" : "border-muted text-muted-foreground")}>{i + 1}. {t}</li>)}
      </ol>
      {step === 0 && (
        <div className="space-y-2">
          {GROUNDS.map((g) => (
            <label key={g[0]} className={cn("flex cursor-pointer gap-3 rounded-lg border p-3 text-sm", sel.includes(g[0]) && "border-primary bg-primary-soft")}>
              <input type="checkbox" className="accent-primary" checked={sel.includes(g[0])} onChange={(e) => setSel((x) => (e.target.checked ? [...x, g[0]] : x.filter((y) => y !== g[0])))} />
              <span><b className="font-mono text-xs text-primary">Art. {g[0]}</b> {T(g[1], g[2])}</span>
            </label>
          ))}
          <p role="status" className="text-xs text-muted-foreground">{T("Select at least one ground to continue. Actual objections must meet Awb requirements; seek advice about deadlines and grounds.", "Kies minstens één grond om verder te gaan. Echte bezwaren moeten aan de Awb voldoen; vraag advies over termijnen en gronden.")}</p>
        </div>
      )}
      {step === 1 && <textarea aria-label={T("Explanation of your objection (optional)", "Toelichting op uw bezwaar (optioneel)")} value={note} onChange={(e) => setNote(e.target.value)} rows={4} className="w-full rounded-lg border bg-card p-3 text-sm" placeholder={T("Optional: explain in your own words", "Optioneel: licht toe in uw eigen woorden")} />}
      {step === 2 && <pre className="whitespace-pre-wrap rounded-lg border bg-surface p-3 font-mono text-xs">{letter}</pre>}
      <div className="mt-4 flex justify-between">
        <Btn variant="outline" disabled={step === 0} onClick={() => setStep(step - 1)}>{T("Back", "Terug")}</Btn>
        {step < 2 ? <Btn disabled={sel.length === 0} onClick={() => setStep(step + 1)}>{T("Next", "Volgende")}</Btn>
          : <Btn variant="accent" disabled={sel.length === 0} onClick={() => onFile(sel, note)}><Gavel className="h-4 w-4" />{T("File Bezwaar", "Bezwaar maken")}</Btn>}
      </div>
    </div>
  );
}
