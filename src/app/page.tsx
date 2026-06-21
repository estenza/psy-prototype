import { redirect } from "next/navigation";
import { AppHeader } from "@/components/layout/app-header";
import { canAccessAdminConsole } from "@/features/admin/lib/admin-console";
import { isAdminConsoleRequest } from "@/features/admin/lib/admin-console-request";
import { DesktopAppShell } from "@/components/layout/desktop-app-shell";
import { FeedSection } from "@/features/feed/components/feed-section";
import { getCurrentUser } from "@/features/auth/lib/current-user";
import { listFeedPosts } from "@/features/feed/lib/post-query-service";

// The home route carries request-specific user state, so keep it dynamic.
export const dynamic = "force-dynamic";

export default async function Home() {
  const adminConsoleRequest = await isAdminConsoleRequest();
  const currentUser = await getCurrentUser();

  if (adminConsoleRequest) {
    redirect(canAccessAdminConsole(currentUser) ? "/admin/users" : "/sign-in");
  }

  const postsPage = await listFeedPosts(currentUser).catch((error) => {
    console.error("[home/list-feed-posts]", error);

    return null;
  });

  return (
    <div className="surface-primary text-label-primary min-h-[100svh] min-[480px]:min-h-dvh">
      <AppHeader />

      <div className="min-[480px]:pt-[var(--app-header-height)]">
        <DesktopAppShell
          centerClassName="w-full max-w-[var(--app-shell-primary-column-width)]"
          fitCenterToContent
        >
          <FeedSection
            initialPageInfo={postsPage?.pageInfo}
            initialPosts={postsPage?.posts ?? []}
            serverError={!postsPage}
          />
        </DesktopAppShell>
      </div>
    </div>
  );
}
