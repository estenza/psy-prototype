import { cn } from "@heroui/styles";
import NextLink from "next/link";
import type { ComponentPropsWithoutRef, ReactNode } from "react";

type ProfileTextLinkProps = Omit<ComponentPropsWithoutRef<typeof NextLink>, "className"> & {
  children: ReactNode;
  className?: string;
};

export const profileTextLinkClassName =
  "app-link-underline pointer-events-auto rounded-none p-0";

export function ProfileTextLink({
  children,
  className = "",
  ...props
}: ProfileTextLinkProps) {
  return (
    <NextLink
      className={cn(profileTextLinkClassName, className)}
      {...props}
    >
      {children}
    </NextLink>
  );
}
