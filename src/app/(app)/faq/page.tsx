import { Faq } from "@/components/faq";

export default function FaqPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Frequently Asked Questions</h1>
        <p className="text-muted-foreground">Everything you need to know about AgencyReports.</p>
      </div>
      <Faq />
    </div>
  );
}
