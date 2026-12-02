import { AuthFormClient } from "@/components/auth-form-client";
import { BarChart3 } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const isLogin = mode === "login";
  return (
    <div className="flex min-h-screen items-center justify-center bg-muted/40 px-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="mx-auto mb-2 flex items-center gap-2 text-xl font-bold">
            <BarChart3 className="h-6 w-6 text-primary" />
            AgencyReports
          </div>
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
