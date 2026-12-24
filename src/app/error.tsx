"use client";

import { useEffect } from "react";
import { AppErrorScreen } from "@/components/layout/app-error-screen";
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
      description="Не получилось загрузить страницу. Попробуйте ещё раз"
      action={(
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
      )}
    />
  );
}
