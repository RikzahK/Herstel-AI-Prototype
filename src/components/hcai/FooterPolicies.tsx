import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useT } from "./shared";

const POLICIES = [
  {
    id: "privacy-statement",
    title: ["Privacy Statement", "Privacyverklaring"],
    paragraphs: [
      ["HERSTEL AI is an independent academic prototype. Use fictional information only; do not enter real personal, financial or identity information.", "HERSTEL AI is een onafhankelijk academisch prototype. Gebruik alleen fictieve informatie; voer geen echte persoonlijke, financiële of identiteitsgegevens in."],
      ["Demonstration records, decisions, objections and audit entries are saved locally in your browser. The prototype does not send these records to an external service. They remain in this browser until Reset Demo Data is used. Locally downloaded exports remain on your device and must be removed separately.", "Demonstratiedossiers, besluiten, bezwaren en auditgegevens worden lokaal in uw browser opgeslagen. Het prototype stuurt deze gegevens niet naar een externe dienst. Ze blijven in deze browser totdat u Demogegevens wissen gebruikt. Gedownloade exports blijven op uw apparaat en moeten afzonderlijk worden verwijderd."],
      ["The prototype illustrates GDPR principles and safeguards; it does not provide a real government service or make legally binding benefit decisions. Images, fonts and the hosting platform may use network requests independently of locally stored demonstration records.", "Het prototype illustreert AVG-beginselen en waarborgen; het biedt geen echte overheidsdienst en neemt geen juridisch bindende toeslagbesluiten. Afbeeldingen, lettertypen en het hostingplatform kunnen netwerkverzoeken gebruiken, los van lokaal opgeslagen demonstratiegegevens."],
    ],
  },
  {
    id: "cookie-policy",
    title: ["Cookie Policy", "Cookiebeleid"],
    paragraphs: [
      ["HERSTEL AI uses browser local storage to retain demonstration data, language preferences and the selected model mode. The application does not implement advertising cookies, tracking cookies or a real DigiD session cookie.", "HERSTEL AI gebruikt lokale browseropslag voor demonstratiegegevens, taalvoorkeuren en de gekozen modelmodus. De toepassing gebruikt geen advertentiecookies, trackingcookies of echte DigiD-sessiecookies."],
      ["Reset Demo Data clears the prototype's saved demonstration state. You can also remove this site's storage through your browser settings. Hosting-platform storage is separate from the prototype's demonstration storage.", "Demogegevens wissen verwijdert de opgeslagen demonstratiestatus van het prototype. U kunt de opslag van deze site ook via uw browserinstellingen verwijderen. Opslag van het hostingplatform staat los van de demonstratieopslag van het prototype."],
    ],
  },
  {
    id: "accessibility-statement",
    title: ["Accessibility Statement", "Toegankelijkheidsverklaring"],
    paragraphs: [
      ["HERSTEL AI aims to support accessible academic demonstrations through labelled controls, visible keyboard focus, keyboard-operable dialogs, English/Dutch content and reduced-motion preferences.", "HERSTEL AI streeft naar toegankelijke academische demonstraties met gelabelde bedieningselementen, zichtbare toetsenbordfocus, met het toetsenbord bedienbare vensters, Engelse/Nederlandse inhoud en voorkeuren voor minder beweging."],
      ["The prototype has not undergone a formal independent accessibility audit. These safeguards are not a certification of WCAG compliance. Complex visualisations and research tools may still have accessibility limitations.", "Het prototype heeft geen formele onafhankelijke toegankelijkheidsaudit ondergaan. Deze waarborgen zijn geen certificering van WCAG-naleving. Complexe visualisaties en onderzoekstools kunnen nog toegankelijkheidsbeperkingen hebben."],
    ],
  },
  {
    id: "report-a-vulnerability",
    title: ["Report a Vulnerability", "Kwetsbaarheid melden"],
    paragraphs: [
      ["For a suspected issue in this academic prototype, prepare a report for the researcher who provided the demonstration: include the affected portal, reproduction steps, expected and observed behaviour, and browser version. Use fictional examples only and omit personal information.", "Stel bij een vermoedelijke kwetsbaarheid in dit academische prototype een melding op voor de onderzoeker die de demonstratie heeft verstrekt: vermeld het betreffende portaal, stappen om het probleem te reproduceren, verwacht en waargenomen gedrag en de browserversie. Gebruik alleen fictieve voorbeelden en laat persoonlijke informatie weg."],
      ["No vulnerability-report submission service or researcher contact address is configured in this prototype. This information panel does not send a report. Do not submit prototype issues to Dutch government benefit services or test systems outside this demonstration.", "In dit prototype is geen indieningsdienst voor kwetsbaarheidsmeldingen of contactadres van de onderzoeker ingesteld. Dit informatievenster verstuurt geen melding. Meld prototypeproblemen niet bij Nederlandse toeslagdiensten en test geen systemen buiten deze demonstratie."],
    ],
  },
] as const;

export function FooterPolicies() {
  const T = useT();
  const [activeId, setActiveId] = useState<string | null>(null);
  const active = POLICIES.find((policy) => policy.id === activeId);
  return <>
    <nav aria-label={T("Policy and accessibility information", "Beleid en toegankelijkheidsinformatie")} className="flex flex-wrap items-center gap-x-4 gap-y-2">
      {POLICIES.map((policy) => <Button key={policy.id} asChild variant="link" className="footer-link h-auto whitespace-normal p-0 text-sm">
        <a href={`#${policy.id}`} onClick={(event) => { event.preventDefault(); setActiveId(policy.id); }}>{T(policy.title[0], policy.title[1])}</a>
      </Button>)}
    </nav>
    <Dialog open={active !== undefined} onOpenChange={(open) => { if (!open) setActiveId(null); }}>
      {active && <DialogContent id={active.id} className="max-h-[90vh] overflow-y-auto">
        <DialogTitle>{T(active.title[0], active.title[1])}</DialogTitle>
        <DialogDescription>HERSTEL AI · {T("Academic Research Prototype", "Academisch onderzoeksprototype")}</DialogDescription>
        <div className="space-y-4 text-sm leading-relaxed">{active.paragraphs.map((paragraph) => <p key={paragraph[0]}>{T(paragraph[0], paragraph[1])}</p>)}</div>
      </DialogContent>}
    </Dialog>
  </>;
}