import { ForgotPasswordClient } from "@/components/forgot-password-client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const dynamic = "force-dynamic";

export default function ForgotPasswordPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-muted/40 px-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/logo.svg" alt="Agency Reports" className="mx-auto mb-2 h-10 w-auto" />
          <CardTitle>Reset your password</CardTitle>
          <CardDescription>We&apos;ll email you a secure reset link</CardDescription>
        </CardHeader>
        <CardContent>
          <ForgotPasswordClient />
        </CardContent>
      </Card>
    </div>
  );
}
