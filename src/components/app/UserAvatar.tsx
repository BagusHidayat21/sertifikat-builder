import Image from "next/image";
import { cn } from "@/lib/utils";
import { orgInitials } from "./OrgMark";

interface UserAvatarProps {
  name: string;
  avatarUrl: string | null;
  size?: "sm" | "md" | "lg";
}

/** The account's photo, or its initials on an ink circle. Decorative: the name is next to it. */
export function UserAvatar({ name, avatarUrl, size = "md" }: UserAvatarProps) {
  const box =
    size === "lg"
      ? "size-14 text-base"
      : size === "sm"
        ? "size-7 text-[0.6875rem]"
        : "size-9 text-xs";
  const px = size === "lg" ? 56 : size === "sm" ? 28 : 36;
  if (avatarUrl) {
    return (
      <Image
        src={avatarUrl}
        alt=""
        width={px}
        height={px}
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
