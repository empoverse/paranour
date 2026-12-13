"use client";

import { signIn } from "next-auth/react";
import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";

export function SignInForm() {
  const params = useSearchParams();
  const callbackUrl = params.get("callbackUrl") || "/";
  const [error, setError] = useState("");

  return (
    <div className="mx-auto max-w-sm px-4 py-16">
      <h1 className="display text-4xl">Connexion</h1>
      <form
        className="mt-8 grid gap-3"
        onSubmit={async (e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          const res = await signIn("credentials", {
            email: fd.get("email"),
            password: fd.get("password"),
            redirect: false,
            callbackUrl,
          });
          if (res?.error) setError("Identifiants incorrects");
          else window.location.href = callbackUrl;
        }}
      >
        <input name="email" type="email" required placeholder="Email" className="h-11 rounded-xl border px-3" />
        <input name="password" type="password" required placeholder="Mot de passe" className="h-11 rounded-xl border px-3" />
        {error && <p className="text-sm text-destructive">{error}</p>}
        <Button type="submit">Entrer</Button>
      </form>
      <p className="mt-6 text-sm text-muted-foreground">
        Pas de compte ?{" "}
        <Link href="/signup" className="text-primary">
          Créer un compte
        </Link>
      </p>
    </div>
  );
}
