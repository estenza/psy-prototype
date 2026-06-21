"use client";

import Link from "next/link";
import { useEffect, useSyncExternalStore, type MouseEvent } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { buttonClassName } from "@/components/ui/button-styles";
import { SpecialistApplicationForm } from "@/features/specialists/components/specialist-application-form";
import {
  clearSpecialistApplicationState,
  readSpecialistApplicationState,
} from "@/features/specialists/components/specialist-application-flow";
import { SpecialistApplicationSuccessCard } from "@/features/specialists/components/specialist-application-success-card";

function subscribeToApplicationStorage(onStoreChange: () => void) {
  window.addEventListener("storage", onStoreChange);

  return () => {
    window.removeEventListener("storage", onStoreChange);
  };
}

function subscribeToClientReady() {
  return () => {};
}

function getApplicationEntrySnapshot() {
  const applicationState = readSpecialistApplicationState();
  const draft = applicationState?.draft;

  if (draft?.applicationStatus === "pending_review") {
    return "pending_review";
  }

  if (draft?.contactVerified) {
    return "contact_verified";
  }

  return "idle";
}

function getServerApplicationEntrySnapshot() {
  return "idle";
}

const APPLICATION_FORM_ANCHOR_ID = "specialist-application-form";

function scrollToApplicationForm(event: MouseEvent<HTMLAnchorElement>) {
  const target = document.getElementById(APPLICATION_FORM_ANCHOR_ID);

  if (!target) {
    return;
  }

  event.preventDefault();

  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  target.scrollIntoView({
    behavior: prefersReducedMotion ? "auto" : "smooth",
    block: "start",
  });
  window.history.pushState(null, "", `#${APPLICATION_FORM_ANCHOR_ID}`);
}

const PROFILE_BENEFITS = [
  {
    title: "Понятный профиль",
    description: "Образование, подходы, темы работы, стоимость и способы связи в одном месте.",
  },
  {
    title: "Контакт с подходящими людьми",
    description: "Пользователи смогут находить вас по темам, запросам и психотерапевтическому подходу.",
  },
  {
    title: "Участие в сообществе",
    description: "После проверки вы сможете публиковать материалы и отвечать в обсуждениях как специалист.",
  },
] as const;

const PLACEMENT_VALUES = [
  {
    title: "Профильное образование",
    description: "Высшее психологическое или смежное образование.",
  },
  {
    title: "Психотерапевтический подход",
    description: "Обучение методу, в котором вы работаете или проходите подготовку.",
  },
  {
    title: "Этичная практика",
    description: "Бережное общение, профессиональные границы и готовность соблюдать правила сообщества.",
  },
  {
    title: "Супервизия — плюс",
    description: "Регулярная супервизия и опыт личной терапии повышают доверие к анкете.",
  },
] as const;

const PLACEMENT_STEPS = [
  {
    title: "Заполните заявку",
    description: "Укажите образование, подходы, опыт и документы.",
  },
  {
    title: "Мы проверим анкету",
    description: "Посмотрим документы и сведения о практике.",
  },
  {
    title: "Проведём короткое знакомство",
    description: "Обсудим опыт, подход и принципы работы.",
  },
  {
    title: "Подготовим профиль",
    description: "Если всё подходит, вы сможете разместить публичную анкету.",
  },
] as const;

const INFO_TILE_CLASS_NAME =
  "surface-elevated grid content-start items-start gap-2 rounded-[28px] p-5";

const STEP_MARKER_CLASS_NAME =
  "z-10 grid size-8 place-items-center rounded-full bg-[var(--accent-primary-soft)] type-caption font-semibold text-[var(--accent-primary)]";

function SpecialistApplicationIntroCard() {
  return (
    <section className="surface-elevated grid gap-5 rounded-[28px] p-5 min-[720px]:p-6">
      <div className="grid gap-3">
        <h2 className="type-h3 font-semibold text-[var(--label-primary)]">
          Разместите анкету специалиста на «внутри.»
        </h2>

        <div className="grid gap-3 type-body text-[var(--label-secondary)]">
          <p>
            «внутри.» — пространство, где люди пишут о личных переживаниях, ищут
            похожий опыт и знакомятся со специалистами. Мы вручную проверяем
            анкеты, чтобы пользователи видели образование, подход, опыт и могли
            осознанно выбрать, к кому обратиться.
          </p>
          <p>
            Размещение анкеты сейчас бесплатное. После заявки мы проверим
            документы и договоримся о коротком звонке-знакомстве.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <Link
          href={`#${APPLICATION_FORM_ANCHOR_ID}`}
          onClick={scrollToApplicationForm}
          className={buttonClassName({
            className: "type-caption-medium",
            size: "m",
            variant: "primary",
          })}
        >
          Заполнить заявку
        </Link>
        <Link
          href="/sign-in?next=%2Ffor-psychologists"
          className={buttonClassName({
            className: "type-caption-medium",
            size: "m",
            variant: "secondary",
          })}
        >
          Уже оставляли заявку? Войти
        </Link>
      </div>
    </section>
  );
}

function SpecialistApplicationBenefitsSection() {
  return (
    <section className="grid gap-3 pt-6">
      <h2 className="pb-2 pl-2 type-h4 font-semibold text-[var(--label-primary)]">
        Что даст анкета
      </h2>

      <div className="grid gap-3 min-[720px]:grid-cols-3">
        {PROFILE_BENEFITS.map((item) => (
          <div key={item.title} className={INFO_TILE_CLASS_NAME}>
            <h3 className="type-caption-medium text-[var(--label-primary)]">
              {item.title}
            </h3>
            <p className="type-caption text-[var(--label-tertiary)]">
              {item.description}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}

function SpecialistApplicationValuesSection() {
  return (
    <section className="grid gap-3 pt-6">
      <h2 className="pb-2 pl-2 type-h4 font-semibold text-[var(--label-primary)]">
        Что важно для размещения
      </h2>

      <div className="grid gap-3 min-[720px]:grid-cols-2">
        {PLACEMENT_VALUES.map((item) => (
          <div key={item.title} className={INFO_TILE_CLASS_NAME}>
            <h3 className="type-caption-medium text-[var(--label-primary)]">
              {item.title}
            </h3>
            <p className="type-caption text-[var(--label-tertiary)]">
              {item.description}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}

function SpecialistApplicationPlacementStepsSection() {
  return (
    <section className="grid gap-3 pt-6">
      <h2 className="pb-2 pl-2 type-h4 font-semibold text-[var(--label-primary)]">
        Как проходит размещение
      </h2>

      <div className="surface-elevated rounded-[28px] p-5">
        <ol className="grid gap-0">
          {PLACEMENT_STEPS.map((step, index) => (
            <li key={step.title} className="grid grid-cols-[32px_minmax(0,1fr)] gap-4">
              <div className="relative grid justify-items-center">
                <span className={STEP_MARKER_CLASS_NAME}>
                  {index + 1}
                </span>
                {index < PLACEMENT_STEPS.length - 1 ? (
                  <span
                    aria-hidden="true"
                    className="absolute bottom-0 top-8 w-0.5 rounded-full bg-[var(--accent-primary-soft)]"
                  />
                ) : null}
              </div>

              <div className="grid gap-1 pb-5 pt-1">
                <h3 className="type-caption-medium text-[var(--label-primary)]">
                  {step.title}
                </h3>
                <p className="type-caption text-[var(--label-tertiary)]">
                  {step.description}
                </p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export function SpecialistApplicationEntry() {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const isClientReady = useSyncExternalStore(
    subscribeToClientReady,
    () => true,
    () => false,
  );
  const applicationSnapshot = useSyncExternalStore(
    subscribeToApplicationStorage,
    getApplicationEntrySnapshot,
    getServerApplicationEntrySnapshot,
  );
  const shouldResetApplication = searchParams.get("resetApplication") === "1";

  useEffect(() => {
    if (!shouldResetApplication) {
      return;
    }

    clearSpecialistApplicationState();
    window.dispatchEvent(new Event("storage"));
    router.replace(pathname);
  }, [pathname, router, shouldResetApplication]);

  useEffect(() => {
    if (shouldResetApplication || applicationSnapshot !== "contact_verified") {
      return;
    }

    router.replace(`${pathname}?flow=application`);
  }, [applicationSnapshot, pathname, router, shouldResetApplication]);

  if (!isClientReady) {
    return (
      <div className="surface-elevated min-h-[496px] w-full rounded-[28px]" />
    );
  }

  if (applicationSnapshot === "pending_review") {
    return <SpecialistApplicationSuccessCard />;
  }

  if (applicationSnapshot === "contact_verified") {
    return (
      <div className="surface-elevated min-h-[496px] w-full rounded-[28px]" />
    );
  }

  return (
    <div className="grid gap-4">
      <SpecialistApplicationIntroCard />
      <SpecialistApplicationBenefitsSection />
      <SpecialistApplicationValuesSection />
      <SpecialistApplicationPlacementStepsSection />
      <div id={APPLICATION_FORM_ANCHOR_ID} className="scroll-mt-24">
        <SpecialistApplicationForm />
      </div>
    </div>
  );
}
