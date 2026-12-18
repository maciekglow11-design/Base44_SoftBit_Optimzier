import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { SectionHeading } from "./section-heading";

const QUESTIONS = [
  {
    question: "Is the app safe to run?",
    answer:
      "Every tweak has a description and a risk level, and the previous state is saved before a value changes. Safety Center restores it, and the log shows exactly what was written.",
  },
  {
    question: "Can I undo a change?",
    answer:
      "Yes — that's the point of the backup. Note that uninstalling the program does not revert tweaks, so restore them in Safety Center first.",
  },
  {
    question: "Do I need administrator rights?",
    answer:
      "Only for system-level tweaks. Many user settings don't need elevation, so the UAC prompt appears when a specific change requires it, not on launch.",
  },
  {
    question: "Does it work without internet?",
    answer:
      "After activation, yes — for up to 3 days. The license lease renews each time the app starts with a connection available.",
  },
  {
    question: "How many PCs does a license cover?",
    answer:
      "As many seats as your account has. You release used seats from the account page yourself, so switching computers doesn't need a support request.",
  },
  {
    question: "Does it work on Windows 10?",
    answer: "Yes. Windows 10 and Windows 11, 64-bit. Older 32-bit installs are not supported.",
  },
  {
    question: "Why does Windows warn during install?",
    answer:
      "The beta installer isn't code-signed yet, so SmartScreen shows a warning. Keep your antivirus on — you never need to disable it for this app.",
  },
  {
    question: "Will it raise my FPS?",
    answer:
      "No promise is made. SoftBit measures system counters before and after a change; frame rate isn't measured in this build, so it isn't claimed.",
  },
];

export function FaqSection() {
  return (
    <section id="faq" className="scroll-mt-24 border-b border-border py-16 sm:py-20">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 lg:grid-cols-[0.85fr_1.15fr] lg:gap-16">
        <SectionHeading
          label="06 — FAQ"
          title="Questions worth asking before you install."
          description="Short answers, no marketing polish. The rest is in the app and the readme."
        />
        <Accordion type="single" collapsible className="w-full">
          {QUESTIONS.map((item) => (
            <AccordionItem key={item.question} value={item.question}>
              <AccordionTrigger className="text-[15px] font-normal hover:no-underline">
                {item.question}
              </AccordionTrigger>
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
