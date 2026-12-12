import { clsx } from "clsx";
import Link from "next/link";

export function Logo({ className }: { className?: string }) {
  return (
    <span className={clsx("inline-flex items-center gap-x-2", className)}>
      <svg viewBox="0 0 16 24" className="h-5 w-auto" aria-hidden="true">
        <rect
          x="0.75"
          y="0.75"
          width="14.5"
          height="22.5"
          rx="3"
          className="fill-none stroke-gray-950 dark:stroke-white"
          strokeWidth="1.5"
        />
        <path d="M6 8.5V15.5L11.5 12L6 8.5Z" className="fill-gray-950 dark:fill-white" />
      </svg>
      <span className="text-sm/6 font-semibold tracking-tight text-gray-950 dark:text-white">
        Reel Studio
      </span>
    </span>
  );
}

export function Navbar() {
  return (
    <div
      className={clsx(
        "sticky top-0 z-10 bg-white/90 backdrop-blur-sm dark:bg-gray-950/90",
        "flex items-center justify-between gap-x-8 px-4 py-4 sm:px-6",
      )}
    >
      <Link href="/" aria-label="Reel Studio home">
        <Logo />
      </Link>
      <nav className="flex gap-x-6 text-sm/6 text-gray-950 dark:text-white">
        <a href="https://www.atlascloud.ai/models" target="_blank" rel="noreferrer">
          Models
        </a>
        <a href="https://www.atlascloud.ai/console" target="_blank" rel="noreferrer">
          Atlas console
        </a>
      </nav>
    </div>
  );
}
