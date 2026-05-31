"use client";

import { VerifiedSpecialistIcon } from "@/components/ui/icons";

export function SpecialistApplicationSuccessCard() {
  return (
    <section
      className="surface-elevated mx-auto grid min-h-[560px] w-full max-w-[936px] content-center justify-items-center gap-6 rounded-[24px] p-8 text-center"
      data-typography-system
    >
      <VerifiedSpecialistIcon size={48} />
      <div className="grid w-full max-w-[384px] gap-3">
        <h2 className="type-h2 font-semibold text-[var(--label-primary)]">
          Спасибо, получили вашу заявку!
        </h2>
        <p className="mx-auto max-w-full type-caption text-[var(--label-secondary)]">
          Рассмотрим ее и в течение трех дней дадим ответ
          на указанную вами почту
        </p>
      </div>
    </section>
  );
}
