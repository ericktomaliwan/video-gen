import { clsx } from "clsx";
import type React from "react";

export function Button({
  className,
  variant = "solid",
  type = "button",
  ...props
}: React.ComponentProps<"button"> & { variant?: "solid" | "outline" }) {
  return (
    <button
      type={type}
      className={clsx(
        className,
        "inline-flex items-center justify-center gap-x-2 rounded-full px-3.5 py-2 text-sm/6 font-semibold",
        "focus:outline-2 focus:outline-offset-2 focus:outline-blue-500",
        "disabled:cursor-not-allowed disabled:opacity-50",
        variant === "solid" &&
          "bg-gray-950 text-white not-disabled:hover:bg-gray-800 dark:bg-gray-700 dark:not-disabled:hover:bg-gray-600",
        variant === "outline" &&
          "text-gray-950 ring-1 ring-gray-950/15 ring-inset not-disabled:hover:bg-gray-950/5 dark:text-white dark:ring-white/15 dark:not-disabled:hover:bg-white/5",
      )}
      {...props}
    />
  );
}
