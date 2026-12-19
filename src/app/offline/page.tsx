import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Offline",
};

export default function OfflinePage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4">
      <div className="flex w-full max-w-md flex-col items-center text-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/logo.svg" alt="Agency Reports" className="h-10 w-auto" />
        <h1 className="mt-8 text-3xl font-bold tracking-tight">You&rsquo;re offline</h1>
        <p className="mt-3 text-muted-foreground">
          Check your internet connection and try again.
        </p>
        <Button asChild className="mt-8">
          <Link href="/dashboard">Try again</Link>
        </Button>
      </div>
    </div>
  );
}
