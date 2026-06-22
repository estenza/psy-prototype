"use client";

import { useMemo, useState } from "react";
import type { ReactNode } from "react";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { MoreMenuButton } from "@/components/ui/more-menu-button";
import { ResponsiveActionMenu } from "@/components/ui/responsive-action-menu";
import {
  ArrowTurnRightIcon,
  BellIcon,
  CircleBanIcon,
  DeleteOutlineIcon,
  EditOutlineIcon,
  EyeOffIcon,
  FlagIcon,
  IgnoreAuthorIcon,
  PersonPlusIcon,
} from "@/components/ui/icons";
import { useAuthClient } from "@/features/auth/components/auth-required-provider";
import {
  COMMUNITY_POST_MENU_ACTIONS,
  OWN_POST_MENU_ACTIONS,
  type PostMenuActionPayload,
  type PostMenuActionId,
} from "@/features/feed/constants/post-menu";
import { isPostOwnedByUser } from "@/features/feed/lib/post-ownership";
import type { Post } from "@/features/feed/types";
import { ContentReportDialog } from "@/features/reports/components/content-report-dialog";
import type { CreateContentReportPayload } from "@/features/reports/types";

type PostMoreMenuProps = {
  onAction: (
    actionId: PostMenuActionId,
    postId: Post["id"],
    payload?: PostMenuActionPayload,
  ) => Promise<void> | void;
  post: Post;
};

type PostMenuRenderItem = {
  icon: ReactNode;
  id: PostMenuActionId;
  label: string;
  labelClassName?: string;
  onSelect: () => void;
};

const MIN_CONFIRM_LOADING_MS = 1000;

function resolveMenuIcon(actionId: PostMenuActionId) {
  if (actionId === "edit") {
    return <EditOutlineIcon />;
  }

  if (actionId === "delete") {
    return <DeleteOutlineIcon />;
  }

  if (actionId === "follow-author") return <PersonPlusIcon />;
  if (actionId === "follow") return <BellIcon />;
  if (actionId === "profile-favorite") return <ArrowTurnRightIcon />;
  if (actionId === "hide") return <IgnoreAuthorIcon />;
  if (actionId === "block-author") return <CircleBanIcon />;
  if (actionId === "report") return <FlagIcon />;
  return <EyeOffIcon />;
}

export function PostMoreMenu({ onAction, post }: PostMoreMenuProps) {
  const { openAuthModal, user } = useAuthClient();
  const isOwnedByCurrentUser = isPostOwnedByUser(post, user);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [isDeleteSubmitting, setIsDeleteSubmitting] = useState(false);
  const [deleteErrorMessage, setDeleteErrorMessage] = useState<string | null>(null);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isReportDialogOpen, setIsReportDialogOpen] = useState(false);
  const [isReportSubmitting, setIsReportSubmitting] = useState(false);
  const [reportErrorMessage, setReportErrorMessage] = useState<string | null>(null);

  const actions = useMemo<PostMenuRenderItem[]>(() => {
    const menuActions = isOwnedByCurrentUser
      ? OWN_POST_MENU_ACTIONS
      : COMMUNITY_POST_MENU_ACTIONS;

    const authorName = post.author.name;

    return menuActions.map((action) => ({
      icon: resolveMenuIcon(action.id),
      id: action.id,
      labelClassName:
        action.id === "profile-favorite" && post.viewer.profileFavorite
          ? "text-[var(--label-primary)]"
          : undefined,
      label:
        action.id === "follow-author"
          ? post.viewer.authorFollowing
            ? `Отписаться от ${authorName}`
            : `Подписаться на ${authorName}`
          : action.id === "profile-favorite" && post.viewer.profileFavorite
            ? "Убрать из Избранного"
          : action.id === "hide"
            ? `Игнорировать ${authorName}`
          : action.id === "block-author"
            ? `В черный список ${authorName}`
            : action.label,
      onSelect: () => {
        if (action.id === "delete") {
          setDeleteErrorMessage(null);
          setIsDeleteDialogOpen(true);
          return;
        }

        if (action.id === "report") {
          if (!user) {
            openAuthModal({
              methodTitle: "Войдите, чтобы отправить жалобу",
            });
            return;
          }

          setReportErrorMessage(null);
          setIsReportDialogOpen(true);
          return;
        }

        void onAction(action.id, post.id);
      },
    }));
  }, [isOwnedByCurrentUser, onAction, openAuthModal, post, user]);

  async function handleDeleteConfirm() {
    setIsDeleteSubmitting(true);
    setDeleteErrorMessage(null);

    try {
      await Promise.all([
        onAction("delete", post.id),
        new Promise((resolve) => {
          window.setTimeout(resolve, MIN_CONFIRM_LOADING_MS);
        }),
      ]);
      setIsDeleteDialogOpen(false);
    } catch (error) {
      setDeleteErrorMessage(
        error instanceof Error
          ? error.message
          : "Не удалось удалить пост.",
      );
    } finally {
      setIsDeleteSubmitting(false);
    }
  }

  async function handleReportSubmit(payload: Pick<CreateContentReportPayload, "details" | "reason">) {
    setIsReportSubmitting(true);
    setReportErrorMessage(null);

    try {
      await onAction("report", post.id, payload);
      setIsReportDialogOpen(false);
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
          ariaLabel="Меню публикации"
          isOpen={isMenuOpen}
          onOpenChange={setIsMenuOpen}
          items={actions}
          popoverClassName="w-[260px]"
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

      {isDeleteDialogOpen ? (
        <ConfirmDialog
          title="Удалить пост?"
          description="Восстановить уже не получится"
          actionLabel="Удалить"
          errorMessage={deleteErrorMessage}
          isLoading={isDeleteSubmitting}
          onClose={() => {
            if (!isDeleteSubmitting) {
              setIsDeleteDialogOpen(false);
              setDeleteErrorMessage(null);
            }
          }}
          onConfirm={() => {
            void handleDeleteConfirm();
          }}
        />
      ) : null}

      {isReportDialogOpen ? (
        <ContentReportDialog
          ariaLabel="Пожаловаться на пост"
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
