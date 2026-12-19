import { HelpCenter } from "@/components/help-center";

export default function HelpPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Help Center</h1>
        <p className="text-muted-foreground">
          Find answers to common questions and learn how to use Agency Reports.
        </p>
      </div>
      <HelpCenter />
    </div>
  );
}
