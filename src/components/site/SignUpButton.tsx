import Link from "next/link";
import { getT } from "@/contexts/language/server";
import { buttonStyles, type ButtonStyleProps } from "./button-styles";

/** "Try it free": a link to the sign-up page. Server component, so it adds no JavaScript. */
export async function SignUpButton({ size = "lg" }: Pick<ButtonStyleProps, "size">) {
  const t = await getT();
  return (
    <Link href="/register" className={buttonStyles({ size })}>
      {t("site.account.signUp")}
    </Link>
  );
}
