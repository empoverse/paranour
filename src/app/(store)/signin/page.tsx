import { Suspense } from "react";
import { SignInForm } from "@/components/store/signin-form";

export const metadata = { title: "Connexion" };

export default function SignInPage() {
  return (
    <Suspense>
      <SignInForm />
    </Suspense>
  );
}
