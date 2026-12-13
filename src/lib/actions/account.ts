"use server";

import bcrypt from "bcryptjs";
import { getPrisma } from "@/lib/prisma";

export async function registerUser(formData: FormData) {
  const name = String(formData.get("name") || "").trim();
  const email = String(formData.get("email") || "").trim().toLowerCase();
  const password = String(formData.get("password") || "");
  if (!email || password.length < 8) {
    return { error: "Email et mot de passe (8 caractères min.) requis." };
  }
  const prisma = getPrisma();
  const exists = await prisma.user.findUnique({ where: { email } });
  if (exists) return { error: "Un compte existe déjà avec cet email." };
  const count = await prisma.user.count();
  const isFirst = count === 0;
  await prisma.user.create({
    data: {
      name,
      email,
      password: await bcrypt.hash(password, 10),
      role: isFirst ? "admin" : "user",
      permissions: isFirst ? ["all"] : [],
      active: true,
    },
  });
  return { ok: true };
}
