"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { registerUser } from "@/lib/actions/account";
import { Button } from "@/components/ui/button";

export default function SignUpPage() {
  const router = useRouter();
  const [error, setError] = useState("");

  return (
    <div className="mx-auto max-w-sm px-4 py-16">
      <h1 className="display text-4xl">Créer un compte</h1>
      <form
        className="mt-8 grid gap-3"
        action={async (fd) => {
          const res = await registerUser(fd);
          if (res.error) setError(res.error);
          else router.push("/signin");
        }}
      >
        <input name="name" placeholder="Nom" className="h-11 rounded-xl border px-3" />
        <input name="email" type="email" required placeholder="Email" className="h-11 rounded-xl border px-3" />
        <input name="password" type="password" required minLength={8} placeholder="Mot de passe" className="h-11 rounded-xl border px-3" />
        {error && <p className="text-sm text-destructive">{error}</p>}
        <Button type="submit">S'inscrire</Button>
      </form>
    </div>
  );
}
