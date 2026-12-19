import { AuthFormClient } from "@/components/auth-form-client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const isLogin = mode === "login";
  return (
    <div className="flex min-h-screen items-center justify-center bg-muted/40 px-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/logo.svg" alt="Agency Reports" className="mx-auto mb-2 h-10 w-auto" />
          <CardTitle>{isLogin ? "Welcome back" : "Create your account"}</CardTitle>
          <CardDescription>
            {isLogin ? "Sign in to your agency dashboard" : "Start your 14-day free trial"}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <AuthFormClient mode={mode} />
        </CardContent>
      </Card>
    </div>
  );
}
