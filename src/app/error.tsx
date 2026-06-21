"use client";

import { useEffect } from "react";
import { AppErrorScreen, HomeLinkButton } from "@/components/layout/app-error-screen";
import { buttonClassName } from "@/components/ui/button-styles";

type AppErrorProps = {
  error: Error & { digest?: string };
  reset: () => void;
};

export default function AppError({ error, reset }: AppErrorProps) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <AppErrorScreen
      title="Что-то пошло не так"
      description="Не получилось загрузить страницу. Можно попробовать ещё раз или вернуться на главную"
      action={(
        <div className="flex flex-col items-center gap-2">
          <button
            type="button"
            className={buttonClassName({
              className: "type-caption-medium",
              size: "m",
              variant: "secondary",
            })}
            onClick={reset}
          >
            Попробовать снова
          </button>
          <HomeLinkButton>На главную</HomeLinkButton>
        </div>
      )}
    />
  );
}
