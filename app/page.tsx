"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";

import { BrandLogo } from "@/components/common/BrandLogo";
import { useAuthStore } from "@/store/auth";

export default function HomePage() {
  const { user, token } = useAuthStore();
  const router = useRouter();

  useEffect(() => {
    const t = setTimeout(() => {
      if (!user || !token) router.replace("/login");
      else if (user.role === "admin") router.replace("/admin");
      else if (user.role === "manager") router.replace("/manager");
      else router.replace("/user");
    }, 350);
    return () => clearTimeout(t);
  }, [user, token, router]);

  return (
    <div className="flex h-dvh flex-col items-center justify-center gap-5 bg-background">
      <motion.div initial={{ scale: 0.85, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}>
        <BrandLogo size={72} className="rounded-2xl shadow-lg shadow-primary/20" />
      </motion.div>
      <div className="h-1 w-32 overflow-hidden rounded-full bg-muted">
        <motion.div
          className="h-full w-1/2 rounded-full bg-primary"
          initial={{ x: "-100%" }}
          animate={{ x: "200%" }}
          transition={{ repeat: Infinity, duration: 1, ease: "easeInOut" }}
        />
      </div>
    </div>
  );
}
