"use client";

import { ChevronDownIcon, LogOutIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useTransition } from "react";
import { toast } from "sonner";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { signOut } from "@/features/auth/actions";
import type { UserRole } from "@/lib/auth/session";

type UserMenuProps = {
  user: { displayName: string; username: string; role: UserRole };
};

/** First user-perceived character, so Thai names keep their vowel/tone marks ("สุ", not "ส"). */
function initial(name: string, locale: string) {
  const segments = new Intl.Segmenter(locale, { granularity: "grapheme" }).segment(name.trim());
  return segments[Symbol.iterator]().next().value?.segment.toUpperCase() ?? "?";
}

export function UserMenu({ user }: UserMenuProps) {
  const t = useTranslations();
  const locale = useLocale();
  const [isSigningOut, startTransition] = useTransition();

  function handleSignOut() {
    startTransition(async () => {
      const result = await signOut(locale);
      if (!result.ok) toast.error(t("auth.signOutFailed"));
    });
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            className="h-11 gap-2 px-2 hover:bg-brand-400 aria-expanded:bg-brand-400"
          />
        }
      >
        <Avatar>
          <AvatarFallback className="bg-white font-semibold text-slate-900">
            {initial(user.displayName, locale)}
          </AvatarFallback>
        </Avatar>
        <span className="hidden max-w-40 truncate md:inline">{user.displayName}</span>
        <span className="sr-only md:hidden">{t("userMenu.label")}</span>
        <ChevronDownIcon className="size-4" aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="flex flex-col items-start gap-1 px-2 py-2">
            <span className="text-base font-semibold text-foreground">{user.displayName}</span>
            <span className="max-w-full truncate text-sm text-muted-foreground">
              {user.username}
            </span>
            <Badge variant="secondary">{t(`userMenu.roles.${user.role}`)}</Badge>
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={handleSignOut} disabled={isSigningOut}>
          <LogOutIcon aria-hidden />
          {isSigningOut ? t("userMenu.signingOut") : t("userMenu.signOut")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
