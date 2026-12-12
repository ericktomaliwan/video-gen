"use client";

import {
  Field,
  Label,
  Listbox,
  ListboxButton,
  ListboxOption,
  ListboxOptions,
  Radio,
  RadioGroup,
  Switch,
} from "@headlessui/react";
import { clsx } from "clsx";
import type React from "react";
import { CheckIcon, ChevronDownIcon } from "./icons";

export function FieldLabel({
  children,
  hint,
}: {
  children: React.ReactNode;
  hint?: React.ReactNode;
}) {
  return (
    <div className="flex items-baseline justify-between gap-x-4">
      <Label className="text-sm/7 font-medium text-gray-950 dark:text-white">
        {children}
      </Label>
      {hint && (
        <span className="text-xs/6 text-gray-500 dark:text-gray-400">
          {hint}
        </span>
      )}
    </div>
  );
}

export type SelectOption<T extends string> = {
  value: T;
  label: string;
  description?: string;
  meta?: string;
};

export function Select<T extends string>({
  label,
  hint,
  value,
  onChange,
  options,
}: {
  label: string;
  hint?: React.ReactNode;
  value: T;
  onChange: (value: T) => void;
  options: SelectOption<T>[];
}) {
  const selected = options.find((option) => option.value === value);
  return (
    <Field>
      <FieldLabel hint={hint}>{label}</FieldLabel>
      <Listbox value={value} onChange={onChange}>
        <ListboxButton
          className={clsx(
            "mt-2 flex w-full items-center justify-between gap-x-3 rounded-lg bg-white px-3 py-1.5 text-left",
            "text-base/6 text-gray-950 sm:text-sm/6 dark:bg-white/10 dark:text-white",
            "outline -outline-offset-1 outline-gray-950/15 data-focus:outline-2 data-focus:outline-blue-500 dark:outline-white/15",
          )}
        >
          <span className="truncate">{selected?.label ?? "Select…"}</span>
          <span className="flex shrink-0 items-center gap-x-3">
            {selected?.meta && (
              <span className="text-xs/6 text-gray-500 dark:text-gray-400">
                {selected.meta}
              </span>
            )}
            <ChevronDownIcon className="stroke-gray-950 dark:stroke-white" />
          </span>
        </ListboxButton>
        <ListboxOptions
          anchor="bottom start"
          transition
          className={clsx(
            "z-20 w-(--button-width) rounded-lg bg-white/90 p-1 shadow-lg outline outline-gray-950/5 backdrop-blur-sm",
            "[--anchor-gap:--spacing(1)] focus:outline-none dark:bg-gray-900/90 dark:outline-white/10",
            "transition duration-100 ease-out data-closed:opacity-0",
          )}
        >
          {options.map((option) => (
            <ListboxOption
              key={option.value}
              value={option.value}
              className="group flex cursor-default gap-x-2 rounded-md px-2.5 py-1.5 select-none data-focus:bg-blue-500"
            >
              <CheckIcon className="mt-1 invisible stroke-gray-950 group-data-focus:stroke-white group-data-selected:visible dark:stroke-white" />
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-x-3">
                  <span className="text-sm/6 font-medium text-gray-950 group-data-focus:text-white dark:text-white">
                    {option.label}
                  </span>
                  {option.meta && (
                    <span className="shrink-0 text-xs/6 text-gray-500 group-data-focus:text-white/80 dark:text-gray-400">
                      {option.meta}
                    </span>
                  )}
                </div>
                {option.description && (
                  <p className="text-xs/5 text-gray-600 group-data-focus:text-white/80 dark:text-gray-400">
                    {option.description}
                  </p>
                )}
              </div>
            </ListboxOption>
          ))}
        </ListboxOptions>
      </Listbox>
    </Field>
  );
}

export function Segmented<T extends string | number>({
  label,
  hint,
  value,
  onChange,
  options,
}: {
  label: string;
  hint?: React.ReactNode;
  value: T;
  onChange: (value: T) => void;
  options: { value: T; label: string }[];
}) {
  return (
    <Field>
      <FieldLabel hint={hint}>{label}</FieldLabel>
      <RadioGroup
        value={value}
        onChange={onChange}
        className="mt-2 flex flex-wrap gap-1.5"
      >
        {options.map((option) => (
          <Radio
            key={String(option.value)}
            value={option.value}
            className={clsx(
              "min-w-11 rounded-full px-3 py-1 text-center text-sm/6 font-medium",
              "text-gray-700 ring-1 ring-gray-950/10 ring-inset dark:text-gray-300 dark:ring-white/10",
              "data-hover:not-data-checked:bg-gray-950/5 dark:data-hover:not-data-checked:bg-white/5",
              "data-checked:bg-gray-950 data-checked:text-white data-checked:ring-gray-950 dark:data-checked:bg-white dark:data-checked:text-gray-950 dark:data-checked:ring-white",
              "focus:outline-none data-focus:outline-2 data-focus:outline-offset-2 data-focus:outline-blue-500",
            )}
          >
            {option.label}
          </Radio>
        ))}
      </RadioGroup>
    </Field>
  );
}

export function Toggle({
  label,
  description,
  checked,
  disabled,
  onChange,
}: {
  label: string;
  description?: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <Field className="flex items-start justify-between gap-x-4">
      <div>
        <Label className="text-sm/7 font-medium text-gray-950 dark:text-white">
          {label}
        </Label>
        {description && (
          <p className="text-xs/5 text-gray-500 dark:text-gray-400">
            {description}
          </p>
        )}
      </div>
      <Switch
        checked={checked}
        disabled={disabled}
        onChange={onChange}
        className={clsx(
          "group relative mt-1 inline-flex h-6 w-10 shrink-0 rounded-full p-0.5 transition-colors data-disabled:cursor-not-allowed data-disabled:opacity-50",
          "bg-gray-950/15 data-checked:bg-gray-950 dark:bg-white/15 dark:data-checked:bg-white",
          "focus:outline-none data-focus:outline-2 data-focus:outline-offset-2 data-focus:outline-blue-500",
        )}
      >
        <span className="size-5 rounded-full bg-white shadow-sm ring-1 ring-gray-950/5 transition-transform group-data-checked:translate-x-4 dark:group-data-checked:bg-gray-950" />
      </Switch>
    </Field>
  );
}
