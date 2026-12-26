import Link from "next/link";

export function LegalFooter() {
  return (
    <div className="mt-12 flex flex-wrap items-center gap-x-6 gap-y-2 border-t pt-6 text-sm">
      <Link href="/terms" className="text-primary underline">Terms of Service</Link>
      <Link href="/privacy" className="text-primary underline">Privacy Policy</Link>
      <Link href="/refund" className="text-primary underline">Refund Policy</Link>
      <Link href="/contact" className="text-primary underline">Contact</Link>
      <a href="mailto:support@agency-reports.com" className="text-primary underline">
        support@agency-reports.com
      </a>
    </div>
  );
}
