import { Suspense } from "react";
import { requireRole } from "@/server/auth/session";

async function Guard({ children }: { children: React.ReactNode }) {
  await requireRole("ministere");
  return children;
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={null}>
      <Guard>{children}</Guard>
    </Suspense>
  );
}
