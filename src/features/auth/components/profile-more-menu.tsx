"use client";

import { toast } from "@/components/feedback/toast";
import { useCallback, useMemo, useState } from "react";
import type { ReactNode } from "react";
import {
  CircleBanIcon,
  FlagIcon,
  IgnoreAuthorIcon,
  LinkActionIcon,
  TelegramIcon,
} from "@/components/ui/icons";
import { MoreMenuButton } from "@/components/ui/more-menu-button";
import { ResponsiveActionMenu } from "@/components/ui/responsive-action-menu";
import { useAuthRequiredAction } from "@/features/auth/hooks/use-auth-required-action";
import {
  requestIgnoreAuthor,
  showIgnoredAuthorToast,
} from "@/features/feed/lib/ignored-author-client";
import {
  requestBlockAuthor,
  showBlockedAuthorToast,
} from "@/features/feed/lib/blocked-author-client";
import { ContentReportDialog } from "@/features/reports/components/content-report-dialog";
import type {
  ContentReportResponse,
  CreateContentReportPayload,
} from "@/features/reports/types";
import { copyTextToClipboard } from "@/lib/copy-to-clipboard";

type ProfileMoreMenuProps = {
  profilePath: string;
  userHandle: string;
  userId: string;
  viewerIsOwner: boolean;
};

type ProfileMenuItem = {
  icon: ReactNode;
  id: "block" | "copy-link" | "ignore" | "report" | "telegram";
  label: string;
  onSelect: () => void | Promise<void>;
};

export function ProfileMoreMenu({
  profilePath,
  userHandle,
  userId,
  viewerIsOwner,
}: ProfileMoreMenuProps) {
  const { runIfAuthorized } = useAuthRequiredAction();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isReportDialogOpen, setIsReportDialogOpen] = useState(false);
  const [isReportSubmitting, setIsReportSubmitting] = useState(false);
  const [reportErrorMessage, setReportErrorMessage] = useState<string | null>(null);

  const getProfileUrl = useCallback(() => {
    return new URL(profilePath, window.location.origin).toString();
  }, [profilePath]);

  const handleCopyLink = useCallback(async () => {
    const copied = await copyTextToClipboard(getProfileUrl());

    if (copied) {
      toast.success("Ссылка на профиль скопирована.");
      return;
    }

    toast.danger("Не удалось поделиться ссылкой.");
  }, [getProfileUrl]);

  const handleTelegramShare = useCallback(() => {
    const telegramShareUrl = new URL("https://t.me/share/url");
    telegramShareUrl.searchParams.set("url", getProfileUrl());
    telegramShareUrl.searchParams.set("text", userHandle);

    const openedWindow = window.open(
      telegramShareUrl.toString(),
      "_blank",
      "noopener,noreferrer",
    );

    if (!openedWindow) {
      window.location.href = telegramShareUrl.toString();
    }
  }, [getProfileUrl, userHandle]);

  const shareItems = useMemo<ProfileMenuItem[]>(() => [
    {
      id: "copy-link",
      label: "Копировать ссылку",
      icon: <LinkActionIcon />,
      onSelect: handleCopyLink,
    },
    {
      id: "telegram",
      label: "Поделиться в Telegram",
      icon: <TelegramIcon />,
      onSelect: handleTelegramShare,
    },
  ], [handleCopyLink, handleTelegramShare]);

  const items = useMemo<ProfileMenuItem[]>(() => {
    if (viewerIsOwner) {
      return shareItems;
    }

    return [
      {
        id: "ignore",
        label: "Игнорировать",
        icon: <IgnoreAuthorIcon />,
        onSelect: () => {
          void runIfAuthorized(async () => {
            await requestIgnoreAuthor(userId);
            showIgnoredAuthorToast({
              authorHandle: userHandle,
              ignoredUserId: userId,
            });
          }).catch((error: unknown) => {
            const message = error instanceof Error
              ? error.message
              : "Не удалось обновить игнор-лист.";
            toast.danger(message);
          });
        },
      },
      {
        id: "block",
        label: "В черный список",
        icon: <CircleBanIcon />,
        onSelect: () => {
          void runIfAuthorized(async () => {
            await requestBlockAuthor(userId);
            showBlockedAuthorToast({
              authorHandle: userHandle,
              blockedUserId: userId,
            });
          }).catch((error: unknown) => {
            const message = error instanceof Error
              ? error.message
              : "Не удалось обновить черный список.";
            toast.danger(message);
          });
        },
      },
      {
        id: "report",
        label: "Пожаловаться",
        icon: <FlagIcon />,
        onSelect: () => {
          void runIfAuthorized(
            () => {
              setReportErrorMessage(null);
              setIsReportDialogOpen(true);
            },
            undefined,
            { methodTitle: "Войдите, чтобы отправить жалобу" },
          );
        },
      },
      ...shareItems,
    ];
  }, [runIfAuthorized, shareItems, userHandle, userId, viewerIsOwner]);

  async function handleReportSubmit(
    payload: Pick<CreateContentReportPayload, "details" | "reason">,
  ) {
    setIsReportSubmitting(true);
    setReportErrorMessage(null);

    try {
      const response = await fetch("/api/reports", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          details: payload.details ?? null,
          reason: payload.reason,
          targetId: userId,
          targetType: "specialist_profile",
        }),
      });
      const responsePayload = (await response.json().catch(() => null)) as
        | (ContentReportResponse & { error?: string })
        | null;

      if (!response.ok) {
        throw new Error(responsePayload?.error ?? "Не удалось отправить жалобу.");
      }

      setIsReportDialogOpen(false);

      if (responsePayload?.duplicate) {
        toast.warning("Вы уже отправляли жалобу на этот материал.");
        return;
      }

      toast.success("Жалоба отправлена. Мы посмотрим материал.");
    } catch (error) {
      setReportErrorMessage(
        error instanceof Error
          ? error.message
          : "Не удалось отправить жалобу.",
      );
    } finally {
      setIsReportSubmitting(false);
    }
  }

  return (
    <>
      <div className="pointer-events-auto relative z-30 shrink-0">
        <ResponsiveActionMenu
          ariaLabel="Меню профиля"
          isOpen={isMenuOpen}
          onOpenChange={setIsMenuOpen}
          items={items}
          popoverClassName="min-w-[220px]"
          renderTrigger={({ isOpen, isMobile, open }) => (
            <MoreMenuButton
              ariaLabel="Еще"
              aria-expanded={isOpen}
              isTooltipDisabled={isOpen}
              onPress={isMobile ? open : undefined}
            />
          )}
        />
      </div>

      {isReportDialogOpen ? (
        <ContentReportDialog
          ariaLabel="Пожаловаться на профиль"
          errorMessage={reportErrorMessage}
          isSubmitting={isReportSubmitting}
          onClose={() => {
            setIsReportDialogOpen(false);
            setReportErrorMessage(null);
          }}
          onSubmit={handleReportSubmit}
        />
      ) : null}
    </>
  );
}
