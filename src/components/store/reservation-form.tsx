"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { createReservation } from "@/lib/actions/admin";
import { Button } from "@/components/ui/button";

export function ReservationForm({ serviceId }: { serviceId: string }) {
  const [pending, start] = useTransition();
  return (
    <form
      className="mt-4 grid gap-2"
      action={(fd) =>
        start(async () => {
          try {
            fd.set("serviceId", serviceId);
            await createReservation(fd);
            toast.success("Demande envoyée");
          } catch (e) {
            toast.error(e instanceof Error ? e.message : "Erreur");
          }
        })
      }
    >
      <input name="fullName" required placeholder="Nom" className="h-10 rounded-xl border px-3 text-sm" />
      <input name="phone" required placeholder="Téléphone" className="h-10 rounded-xl border px-3 text-sm" />
      <Button type="submit" disabled={pending}>
        {pending ? "…" : "Réserver"}
      </Button>
    </form>
  );
}
