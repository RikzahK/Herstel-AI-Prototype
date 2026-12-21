import { RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FooterPolicies } from "./FooterPolicies";
import { useT } from "./shared";

export function Footer({ onReset }: { onReset?: () => void }) {
  const T = useT();
  return <footer className="institutional-footer mt-10">
    <div className="w-full px-5 py-7 sm:px-8 lg:px-10">
      <div className="footer-columns grid grid-cols-1 items-start gap-x-8 gap-y-5 text-xs leading-relaxed md:grid-cols-2 lg:grid-cols-4">
        <section>
          <h2 className="footer-heading">{T("Legal Disclaimer", "Juridische disclaimer")}</h2>
          <p>{T("HERSTEL AI is an independent academic research prototype, not affiliated with or endorsed by the Dutch Government, Belastingdienst, or Dienst Toeslagen. Institutional names are used solely for illustration.", "HERSTEL AI is een onafhankelijk academisch onderzoeksprototype, niet verbonden aan of goedgekeurd door de Nederlandse overheid, Belastingdienst of Dienst Toeslagen. Institutionele namen worden uitsluitend gebruikt ter illustratie.")}</p>
        </section>
        <section>
          <h2 className="footer-heading">{T("Data Protection & GDPR Safeguards", "Gegevensbescherming en AVG-waarborgen")}</h2>
          <p>{T("Built around GDPR principles—including data minimisation (Art. 5), automated decision-making safeguards (Art. 22), transparency, and objection rights. All demo records remain stored locally in your browser until reset, no personal data is sent.", "Gebouwd rond AVG-beginselen, waaronder dataminimalisatie (art. 5), waarborgen bij geautomatiseerde besluitvorming (art. 22), transparantie en het recht op bezwaar. Alle demogegevens blijven lokaal in uw browser opgeslagen totdat u ze wist; er worden geen persoonsgegevens verzonden.")}</p>
        </section>
        <section>
          <h2 className="footer-heading">{T("Academic Research & Attribution", "Academisch onderzoek en bronvermelding")}</h2>
          <p>{T("All applicants, cases, letters, scenarios, and demonstration figures are fictional or synthetic, created solely for MSc Artificial Intelligence research (Module: CP70070O – Responsible AI, University of West London).", "Alle aanvragers, dossiers, brieven, scenario’s en demonstratiecijfers zijn fictief of synthetisch en uitsluitend gemaakt voor MSc-onderzoek in Artificial Intelligence (module: CP70070O – Responsible AI, University of West London).")}</p>
        </section>
        <section>
          <h2 className="footer-heading">{T("Research Framework", "Onderzoekskader")}</h2>
          <p>{T("Informed by Shneiderman's Human-Centred AI (HCAI) framework and EU Trustworthy AI Guidelines, exploring fairness, explainability, human oversight, and accountable public-sector AI.", "Gebaseerd op Shneidermans Human-Centred AI (HCAI)-kader en de EU-richtlijnen voor betrouwbare AI, met aandacht voor eerlijkheid, uitlegbaarheid, menselijk toezicht en verantwoordelijke AI in de publieke sector.")}</p>
        </section>
      </div>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-footer-divider py-4">
        <FooterPolicies />
        <Button variant="outline" onClick={onReset} disabled={!onReset} className="footer-reset shrink-0"><RotateCcw />{T("Reset Demo Data", "Demogegevens wissen")}</Button>
      </div>
    </div>
  </footer>;
}
