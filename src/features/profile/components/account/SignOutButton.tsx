"use client";

import { LogOut } from "lucide-react";
import { buttonStyles } from "@/components/site/button-styles";
import { useAuth } from "@/contexts/AuthContext";

/** Signs out of every device, like the account menu. */
export function SignOutButton({ label }: { label: string }) {
  const { signOut } = useAuth();
  return (
    <button
      type="button"
      onClick={() => void signOut()}
      className={buttonStyles({ variant: "secondary", size: "sm", className: "w-full" })}
    >
      <LogOut aria-hidden="true" />
      {label}
    </button>
  );
}
