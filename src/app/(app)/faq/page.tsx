import { FaqBrowser } from "@/components/faq-browser";

export default function FaqPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="text-center">
        <h1 className="text-2xl font-bold">Frequently Asked Questions</h1>
        <p className="text-muted-foreground">
          Everything you need to know about Agency Reports.
        </p>
      </div>
      <FaqBrowser />
    </div>
  );
}
