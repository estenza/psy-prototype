"use client";

import { VerifiedSpecialistIcon } from "@/components/ui/icons";

const SUCCESS_STEPS = [
  "В течение 3 дней проверим анкету и документы и свяжемся с вами по указанному контакту.",
  "Если документы в порядке, мы предложим короткий 30-минутный видеозвонок, чтобы познакомиться и обсудить ваш опыт, подход и принципы работы.",
  "Обычно мы даём ответ сразу или в течение 24 часов. Если всё подходит, вы сможете подготовить и разместить публичную анкету на сайте.",
];

const stepMarkerBaseClassName = "z-10 grid size-8 place-items-center rounded-full type-caption font-semibold";

export function SpecialistApplicationSuccessCard() {
  return (
    <section
      className="surface-elevated mx-auto grid min-h-[560px] w-full max-w-[936px] content-center justify-items-center gap-6 rounded-[24px] p-8 text-center"
      data-typography-system
    >
      <VerifiedSpecialistIcon size={48} />
      <div className="grid w-full max-w-[560px] gap-12">
        <h2 className="type-h2 font-semibold text-[var(--label-primary)]">
          Спасибо, получили вашу заявку!
        </h2>
        <ol className="mx-auto grid gap-0 pt-1 text-left">
          {SUCCESS_STEPS.map((step, index) => (
            <li key={step} className="grid grid-cols-[32px_minmax(0,424px)] gap-4">
              <div className="relative grid justify-items-center">
                <span
                  className={`${stepMarkerBaseClassName} ${
                    index === 0
                      ? "bg-[var(--accent-primary)] text-white"
                      : "bg-[var(--accent-primary-soft)] text-[var(--accent-primary)]"
                  }`}
                >
                  {index + 1}
                </span>
                {index < SUCCESS_STEPS.length - 1 ? (
                  <>
                    <span
                      aria-hidden="true"
                      className="absolute bottom-0 top-8 w-0.5 rounded-full bg-[var(--accent-primary-soft)]"
                    />
                    {index === 0 ? (
                      <span
                        aria-hidden="true"
                        className="absolute top-8 h-[calc((100%-2rem)/2)] w-0.5 rounded-full bg-[var(--accent-primary)]"
                      />
                    ) : null}
                  </>
                ) : null}
              </div>
              <p className="pb-5 pt-1.5 type-caption text-[var(--label-secondary)]">
                {step}
              </p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
