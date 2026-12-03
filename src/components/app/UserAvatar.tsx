import Image from "next/image";
import { cn } from "@/lib/utils";
import { orgInitials } from "./OrgMark";

interface UserAvatarProps {
  name: string;
  avatarUrl: string | null;
  size?: "md" | "lg";
}

/** The account's photo, or its initials on an ink circle. Decorative: the name is next to it. */
export function UserAvatar({ name, avatarUrl, size = "md" }: UserAvatarProps) {
  const box = size === "lg" ? "size-14 text-base" : "size-9 text-xs";
  if (avatarUrl) {
    return (
      <Image
        src={avatarUrl}
        alt=""
        width={size === "lg" ? 56 : 36}
        height={size === "lg" ? 56 : 36}
        unoptimized
        className={cn(box, "shrink-0 rounded-full border border-line object-cover")}
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className={cn(
        box,
        "grid shrink-0 place-items-center rounded-full bg-ink font-bold text-paper",
      )}
    >
      {orgInitials(name)}
    </span>
  );
}
