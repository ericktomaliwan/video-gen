import { Navbar } from "@/components/navbar";
import { Studio } from "@/components/studio";

export default function Page() {
  return (
    <div className="pb-30">
      <Navbar />
      <main className="px-4 sm:px-6">
        <div className="mx-auto max-w-7xl">
          <h1 className="mt-8 text-3xl/10 font-normal tracking-tight text-gray-950 sm:mt-12 dark:text-white">
            Make a vertical video
          </h1>
          <p className="mt-3 max-w-xl text-base/7 text-gray-700 dark:text-gray-400">
            Add images if you want, describe the shot, and pick a model.
            Everything renders in 9:16, ready for TikTok, Reels and Shorts.
          </p>
          <div className="mt-10">
            <Studio />
          </div>
        </div>
      </main>
    </div>
  );
}
