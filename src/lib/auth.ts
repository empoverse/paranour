import type { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import GoogleProvider from "next-auth/providers/google";
import bcrypt from "bcryptjs";
import { getPrisma } from "@/lib/prisma";

export const authOptions: NextAuthOptions = {
  providers: [
    ...(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
      ? [
          GoogleProvider({
            clientId: process.env.GOOGLE_CLIENT_ID,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET,
          }),
        ]
      : []),
    CredentialsProvider({
      name: "Identifiants",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Mot de passe", type: "password" },
      },
      async authorize(credentials) {
        const email = credentials?.email?.toLowerCase().trim();
        const password = credentials?.password;
        if (!email || !password) return null;

        const prisma = getPrisma();
        const user = await prisma.user.findUnique({ where: { email } });
        if (!user || !user.active) return null;

        const ok = await bcrypt.compare(password, user.password);
        if (!ok) return null;

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          image: user.image,
          role: user.role,
          permissions: user.permissions,
          active: user.active,
        };
      },
    }),
  ],
  session: { strategy: "jwt" },
  callbacks: {
    async jwt({ token, user, account, profile, trigger }) {
      const prisma = getPrisma();

      if (user) {
        token.id = user.id;
        token.role = (user as { role?: string }).role || "user";
        token.permissions = (user as { permissions?: string[] }).permissions || [];
        token.active = (user as { active?: boolean }).active !== false;
        token.refreshedAt = Date.now();
      }

      if (account?.provider === "google" && profile && "email" in profile && profile.email) {
        const email = profile.email.toLowerCase();
        const existing = await prisma.user.findUnique({ where: { email } });
        if (!existing) {
          const count = await prisma.user.count();
          const created = await prisma.user.create({
            data: {
              email,
              name: profile.name,
              image: (profile as { picture?: string }).picture,
              password: await bcrypt.hash(crypto.randomUUID(), 10),
              role: count === 0 ? "admin" : "user",
              permissions: count === 0 ? ["all"] : [],
              active: true,
            },
          });
          token.id = created.id;
          token.role = created.role;
          token.permissions = created.permissions;
          token.active = created.active;
          token.refreshedAt = Date.now();
        } else if (!existing.active) {
          token.id = undefined;
          token.role = "user";
          token.permissions = [];
          token.active = false;
        } else {
          token.id = existing.id;
          token.role = existing.role;
          token.permissions = existing.permissions;
          token.active = existing.active;
          token.refreshedAt = Date.now();
        }
      }

      // Refresh role / permissions / active periodically (and on session.update)
      const refreshedAt = typeof token.refreshedAt === "number" ? token.refreshedAt : 0;
      if (
        token.id &&
        !user &&
        (trigger === "update" || Date.now() - refreshedAt > 60_000)
      ) {
        const fresh = await prisma.user.findUnique({
          where: { id: token.id as string },
          select: { role: true, permissions: true, active: true },
        });
        if (!fresh || !fresh.active) {
          token.role = "user";
          token.permissions = [];
          token.active = false;
        } else {
          token.role = fresh.role;
          token.permissions = fresh.permissions;
          token.active = fresh.active;
        }
        token.refreshedAt = Date.now();
      }

      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string;
        session.user.role = (token.role as string) || "user";
        session.user.permissions = (token.permissions as string[]) || [];
        session.user.active = token.active !== false;
      }
      return session;
    },
  },
  pages: {
    signIn: "/signin",
    error: "/signin",
  },
  debug: false,
  secret: process.env.NEXTAUTH_SECRET,
};
