import NextAuth from "next-auth";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { authConfig } from "@/auth.config";
import { prisma } from "@/lib/prisma";
import { ensureDefaultCategories } from "@/lib/seed-categories";

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  adapter: PrismaAdapter(prisma),
  session: {
    strategy: "jwt",
  },
  events: {
    async createUser({ user }) {
      if (user.id) {
        await ensureDefaultCategories(user.id);
      }
    },
  },
  callbacks: {
    ...authConfig.callbacks,
    async signIn({ user }) {
      if (user.id) {
        try {
          await ensureDefaultCategories(user.id);
        } catch (error) {
          console.error("Gagal menyemai kategori default:", error);
        }
      }
      return true;
    },
  },
});
