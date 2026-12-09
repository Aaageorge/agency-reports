import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { LifeBuoy, BookOpen, MessageSquare } from "lucide-react";

const ARTICLES = [
  {
    title: "Connecting Google Analytics 4",
    description: "Step-by-step guide to linking a GA4 property via service account.",
  },
  {
    title: "Connecting Meta Ads",
    description: "How to generate an access token and find your ad account ID.",
  },
  {
    title: "Publishing & sharing reports",
    description: "Make a client report public and share the link with your client.",
  },
  {
    title: "Importing CSV / Excel data",
    description: "Bring historical metrics into a client report manually.",
  },
];

export default function HelpPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center gap-3">
        <LifeBuoy className="h-8 w-8 text-primary" />
        <div>
          <h1 className="text-2xl font-bold">Help Center</h1>
          <p className="text-muted-foreground">Guides and answers for AgencyReports.</p>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {ARTICLES.map((a) => (
          <Card key={a.title}>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <BookOpen className="h-4 w-4 text-primary" />
                {a.title}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">{a.description}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-4 p-6">
          <div className="flex items-center gap-3">
            <MessageSquare className="h-6 w-6 text-primary" />
            <div>
              <div className="font-semibold">Still need help?</div>
              <div className="text-sm text-muted-foreground">
                Check the FAQ or reach out to support.
              </div>
            </div>
          </div>
          <div className="flex gap-2">
            <Button asChild variant="outline" size="sm">
              <Link href="/faq">View FAQ</Link>
            </Button>
            <Button asChild size="sm">
              <a href="mailto:support@agencyreports.app">Contact support</a>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
