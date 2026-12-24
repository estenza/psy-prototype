"use client";

import { toast } from "@/components/feedback/toast";
import { useState } from "react";
import { ToggleSwitch } from "@/components/ui/toggle-switch";
import type {
  NotificationPreferenceKey,
  NotificationPreferences,
} from "@/features/auth/types";

type NotificationPreferencesCardProps = {
  className?: string;
  embedded?: boolean;
  initialPreferences: NotificationPreferences;
  title?: string;
};

const NOTIFICATION_PREFERENCE_ITEMS: Array<{
  description: string;
  key: NotificationPreferenceKey;
  title: string;
}> = [
  {
    key: "postReplies",
    title: "Комментарии в моих постах",
    description: "Новые комментарии от пользователей и специалистов в созданных вами постах",
  },
  {
    key: "directReplies",
    title: "Комментарии к моим комментариям",
    description: "Комментарии в ветках, где другой человек продолжил именно ваш комментарий",
  },
  {
    key: "followedPostReplies",
    title: "Комментарии в отслеживаемых постах",
    description: "Новые комментарии в чужих постах, для которых вы включили действие «Следить за постом»",
  },
  {
    key: "followedAuthorPosts",
    title: "Новые посты авторов",
    description: "Публикации пользователей и специалистов, на которых вы подписаны",
  },
  {
    key: "newFollowers",
    title: "Новые подписчики",
    description: "Когда кто-то подписывается на ваш профиль",
  },
  {
    key: "systemMessages",
    title: "Важные сообщения внутри",
    description: "Новости, рекомендации и важные изменения платформы",
  },
];

async function updatePreference(nextPreferences: Partial<NotificationPreferences>) {
  const response = await fetch("/api/notification-preferences", {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(nextPreferences),
  });

  const payload = (await response.json().catch(() => null)) as {
    error?: string;
    preferences?: NotificationPreferences;
  } | null;

  if (!response.ok || !payload?.preferences) {
    throw new Error(payload?.error ?? "Не удалось сохранить настройки уведомлений.");
  }

  return payload.preferences;
}

export function NotificationPreferencesCard({
  className = "",
  embedded = false,
  initialPreferences,
  title,
}: NotificationPreferencesCardProps) {
  const [preferences, setPreferences] = useState(initialPreferences);
  const [pendingKey, setPendingKey] = useState<NotificationPreferenceKey | null>(null);

  function handleToggle(key: NotificationPreferenceKey) {
    const previousPreferences = preferences;
    const nextValue = !preferences[key];
    const optimisticPreferences = {
      ...preferences,
      [key]: nextValue,
    };

    setPreferences(optimisticPreferences);
    setPendingKey(key);

    void updatePreference({ [key]: nextValue })
      .then((savedPreferences) => {
        setPreferences(savedPreferences);
      })
      .catch((error: unknown) => {
        setPreferences(previousPreferences);
        toast.danger(
          error instanceof Error
            ? error.message
            : "Не удалось сохранить настройки уведомлений.",
        );
      })
      .finally(() => {
        setPendingKey((currentKey) => (currentKey === key ? null : currentKey));
      });
  }

  return (
    <section className={`${embedded ? "overflow-hidden" : "surface-elevated overflow-hidden rounded-[28px]"} ${className}`.trim()}>
      {title && !embedded ? (
        <header className="px-5 pt-4">
          <h4 className="type-h4 font-semibold text-[var(--label-primary)]">
            {title}
          </h4>
        </header>
      ) : null}

      <div className="divide-y divide-[var(--separator)]">
        {NOTIFICATION_PREFERENCE_ITEMS.map((item) => (
          <div
            key={item.key}
            className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left"
          >
            <span className="min-w-0">
              <span className="type-body-medium block text-[var(--label-primary)]">
                {item.title}
              </span>
              <span className="mt-1 block type-caption text-[var(--label-tertiary)]">
                {item.description}
              </span>
            </span>
            <ToggleSwitch
              aria-label={item.title}
              checked={preferences[item.key]}
              disabled={pendingKey === item.key}
              onClick={() => handleToggle(item.key)}
            />
          </div>
        ))}
      </div>
    </section>
  );
}
