import type {
  KeyboardEvent as ReactKeyboardEvent,
  MouseEvent as ReactMouseEvent,
} from "react";
import type { SpecialistGender } from "@/features/auth/types";

export const SPECIALIST_GENDER_OPTIONS: Array<{
  label: string;
  value: SpecialistGender;
}> = [
  { label: "Мужской", value: "male" },
  { label: "Женский", value: "female" },
];

export const REQUIRED_FIELD_ERROR = "Обязательное поле";
const BIRTH_DATE_FORMAT_ERROR = "Введите дату в формате дд.мм.гггг";
const BIRTH_DATE_INVALID_ERROR = "Введите корректную дату";
const BIRTH_DATE_FUTURE_ERROR = "Год рождения не может быть из будущего";

export function formatBirthDateDisplayValue(value: string | null) {
  if (!value) {
    return "";
  }

  const [year, month, day] = value.split("-");

  if (!year || !month || !day) {
    return "";
  }

  return `${day}.${month}.${year}`;
}

export function formatBirthDateInputValue(value: string) {
  let digitCount = 0;
  let hasDaySeparator = false;
  let hasMonthSeparator = false;
  let nextValue = "";

  for (const character of value) {
    if (/\d/.test(character)) {
      if (digitCount >= 8) {
        continue;
      }

      if (digitCount === 2 && !hasDaySeparator) {
        nextValue += ".";
        hasDaySeparator = true;
      }

      if (digitCount === 4 && !hasMonthSeparator) {
        nextValue += ".";
        hasMonthSeparator = true;
      }

      nextValue += character;
      digitCount += 1;
      continue;
    }

    if (character !== ".") {
      continue;
    }

    if (digitCount === 2 && !hasDaySeparator) {
      nextValue += ".";
      hasDaySeparator = true;
      continue;
    }

    if (digitCount === 4 && hasDaySeparator && !hasMonthSeparator) {
      nextValue += ".";
      hasMonthSeparator = true;
    }
  }

  return nextValue;
}

export function parseBirthDateInputValue(value: string) {
  if (!value.trim()) {
    return {
      error: REQUIRED_FIELD_ERROR,
      value: null,
    };
  }

  if (!/^\d{2}\.\d{2}\.\d{4}$/.test(value)) {
    return {
      error: BIRTH_DATE_FORMAT_ERROR,
      value: null,
    };
  }

  const [dayPart, monthPart, yearPart] = value.split(".");
  const day = Number(dayPart);
  const month = Number(monthPart);
  const year = Number(yearPart);
  const now = new Date();

  if (day < 1 || day > 31 || month < 1 || month > 12) {
    return {
      error: BIRTH_DATE_INVALID_ERROR,
      value: null,
    };
  }

  if (year > now.getFullYear()) {
    return {
      error: BIRTH_DATE_FUTURE_ERROR,
      value: null,
    };
  }

  const parsedDate = new Date(year, month - 1, day);
  const isValidDate =
    parsedDate.getFullYear() === year
    && parsedDate.getMonth() === month - 1
    && parsedDate.getDate() === day;

  if (!isValidDate || parsedDate.getTime() > now.getTime()) {
    return {
      error: BIRTH_DATE_INVALID_ERROR,
      value: null,
    };
  }

  return {
    error: null,
    value: `${yearPart}-${monthPart}-${dayPart}`,
  };
}

function getBirthDateSegmentRange(cursorPosition: number) {
  if (cursorPosition <= 2) {
    return { end: 2, start: 0 };
  }

  if (cursorPosition <= 5) {
    return { end: 5, start: 3 };
  }

  return { end: 10, start: 6 };
}

export function replaceBirthDateSegmentOnKeyDown(
  event: ReactKeyboardEvent<HTMLInputElement>,
  onChange: (value: string) => void,
) {
  if (
    event.altKey
    || event.ctrlKey
    || event.metaKey
    || event.key.length !== 1
    || !/\d/.test(event.key)
  ) {
    return;
  }

  const input = event.currentTarget;
  const value = input.value;

  if (!/^\d{2}\.\d{2}\.\d{4}$/.test(value)) {
    return;
  }

  const selectionStart = input.selectionStart ?? 0;
  const range = getBirthDateSegmentRange(selectionStart);
  const writeIndex = Math.min(
    Math.max(selectionStart, range.start),
    range.end - 1,
  );
  const nextValueCharacters = value.split("");

  event.preventDefault();
  nextValueCharacters[writeIndex] = event.key;

  const nextCursorPosition = Math.min(writeIndex + 1, range.end);

  onChange(nextValueCharacters.join(""));
  window.requestAnimationFrame(() => {
    input.setSelectionRange(nextCursorPosition, nextCursorPosition);
  });
}

export function selectBirthDateSegmentOnMouseDown(
  event: ReactMouseEvent<HTMLInputElement>,
) {
  if (event.detail !== 2) {
    return;
  }

  const input = event.currentTarget;
  const range = getBirthDateSegmentRange(input.selectionStart ?? 0);

  event.preventDefault();
  input.focus();
  window.requestAnimationFrame(() => {
    input.setSelectionRange(range.start, Math.min(range.end, input.value.length));
  });
}
