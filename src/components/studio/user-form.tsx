"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { saveUser } from "@/lib/actions/admin";
import { ADMIN_PERMISSIONS } from "@/lib/permissions";
import { Button } from "@/components/ui/button";

export type UserFormValue = {
  id: string;
  email: string;
  name: string | null;
  role: "user" | "admin";
  active: boolean;
  permissions: string[];
};

export function UserForm({
  user,
  onSuccess,
}: {
  user?: UserFormValue;
  onSuccess?: () => void;
}) {
  const [pending, start] = useTransition();
  const [role, setRole] = useState<"user" | "admin">(user?.role || "user");
  const router = useRouter();

  return (
    <form
      className="grid gap-4"
      action={(fd) =>
        start(async () => {
          try {
            if (user) fd.set("id", user.id);
            await saveUser(fd);
            toast.success(user ? "Compte mis à jour" : "Compte créé");
            router.refresh();
            onSuccess?.();
          } catch (e) {
            toast.error(e instanceof Error ? e.message : "Erreur");
          }
        })
      }
    >
      <label className="grid gap-1.5">
        <span className="text-xs text-muted-foreground">Nom</span>
        <input
          name="name"
          defaultValue={user?.name || ""}
          placeholder="Nom affiché"
          className="h-11 rounded-xl border border-border bg-card px-3"
        />
      </label>

      <label className="grid gap-1.5">
        <span className="text-xs text-muted-foreground">Email</span>
        <input
          name="email"
          type="email"
          required
          defaultValue={user?.email}
          placeholder="email@exemple.ma"
          className="h-11 rounded-xl border border-border bg-card px-3"
        />
      </label>

      <label className="grid gap-1.5">
        <span className="text-xs text-muted-foreground">
          Mot de passe {user ? "(laisser vide pour conserver)" : ""}
        </span>
        <input
          name="password"
          type="password"
          required={!user}
          minLength={user ? undefined : 8}
          placeholder={user ? "••••••••" : "8 caractères min."}
          className="h-11 rounded-xl border border-border bg-card px-3"
          autoComplete="new-password"
        />
      </label>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1.5">
          <span className="text-xs text-muted-foreground">Rôle</span>
          <select
            name="role"
            value={role}
            onChange={(e) => setRole(e.target.value as "user" | "admin")}
            className="h-11 rounded-xl border border-border bg-card px-3"
          >
            <option value="user">Client</option>
            <option value="admin">Admin Studio</option>
          </select>
        </label>

        <label className="flex h-11 items-center gap-2 self-end rounded-xl border border-border bg-card px-3">
          <input
            type="checkbox"
            name="active"
            defaultChecked={user?.active !== false}
            className="h-4 w-4 rounded border-border"
          />
          <span className="text-sm">Compte actif</span>
        </label>
      </div>

      {role === "admin" && (
        <fieldset className="rounded-2xl border border-border p-3">
          <legend className="px-1 text-xs text-muted-foreground">Permissions Studio</legend>
          <div className="mt-1 grid gap-2">
            {ADMIN_PERMISSIONS.map((perm) => (
              <label
                key={perm.key}
                className="flex items-start gap-2 rounded-xl px-2 py-1.5 hover:bg-secondary/50"
              >
                <input
                  type="checkbox"
                  name="permissions"
                  value={perm.key}
                  defaultChecked={
                    user?.permissions?.includes(perm.key) ||
                    (!user && perm.key === "all") ||
                    (user?.role === "admin" &&
                      (user.permissions.length === 0 || user.permissions.includes("all")) &&
                      perm.key === "all")
                  }
                  className="mt-0.5 h-4 w-4 rounded border-border"
                />
                <span>
                  <span className="block text-sm font-medium">{perm.label}</span>
                  <span className="block text-[11px] text-muted-foreground">{perm.hint}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      )}

      <Button type="submit" disabled={pending} className="w-full rounded-full">
        {pending ? "Enregistrement…" : user ? "Enregistrer" : "Créer le compte"}
      </Button>
    </form>
  );
}
