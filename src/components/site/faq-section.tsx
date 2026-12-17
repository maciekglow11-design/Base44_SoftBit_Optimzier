import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { SectionHeading } from "./section-heading";

const QUESTIONS = [
  {
    question: "Czy aplikacja jest bezpieczna?",
    answer:
      "Każdy tweak ma opis i oznaczenie ryzyka, a przed zmianą powstaje kopia poprzedniego stanu. Zmiany można cofnąć w Safety Center, a dziennik pokazuje dokładnie, co zostało zmienione.",
  },
  {
    question: "Czy mogę cofnąć zmiany?",
    answer:
      "Tak. Safety Center przywraca zapisany stan rejestru i ustawień. Pamiętaj, że odinstalowanie programu nie cofa tweaków — zrób to wcześniej w aplikacji.",
  },
  {
    question: "Czy potrzebuję uprawnień administratora?",
    answer:
      "Tylko dla zmian systemowych. Wiele ustawień użytkownika nie wymaga podniesienia uprawnień, więc aplikacja prosi o UAC dopiero wtedy, gdy dana zmiana naprawdę tego potrzebuje.",
  },
  {
    question: "Czy aplikacja działa bez internetu?",
    answer:
      "Po aktywacji tak — do 3 dni bez połączenia. Licencja odnawia się przy każdym uruchomieniu z dostępem do sieci.",
  },
  {
    question: "Ile komputerów obejmuje licencja?",
    answer:
      "Tyle, ile miejsc przypisano do Twojego konta. Zużyte miejsca zwalniasz w panelu konta, więc zmiana komputera nie wymaga kontaktu z supportem.",
  },
  {
    question: "Czy to działa na Windows 10?",
    answer: "Tak, aplikacja obsługuje Windows 10 i Windows 11 w wersji 64-bit.",
  },
  {
    question: "Dlaczego Windows ostrzega przy instalacji?",
    answer:
      "Instalator zamkniętej bety nie ma podpisu wydawcy, więc SmartScreen może pokazać ostrzeżenie. Nie wyłączaj przy tym antywirusa.",
  },
  {
    question: "Czy aplikacja obiecuje więcej FPS?",
    answer:
      "Nie. SoftBit mierzy odczyty systemowe przed i po zmianach — klatki na sekundę nie są w tej wersji mierzone, więc nie obiecujemy ich wzrostu.",
  },
];

export function FaqSection() {
  return (
    <section id="faq" className="scroll-mt-24 border-b border-border/60 py-20">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 lg:grid-cols-[0.8fr_1.2fr]">
        <SectionHeading
          eyebrow="FAQ"
          title="Pytania, które warto zadać przed instalacją"
          description="Krótkie odpowiedzi bez marketingowego lakieru. Reszta jest w aplikacji i w dokumentacji."
        />
        <Accordion type="single" collapsible className="w-full">
          {QUESTIONS.map((item) => (
            <AccordionItem key={item.question} value={item.question}>
              <AccordionTrigger>{item.question}</AccordionTrigger>
              <AccordionContent className="text-sm leading-relaxed text-muted-foreground">
                {item.answer}
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>
    </section>
  );
}
