import { AppHeader } from "@/components/layout/app-header";
import { DesktopAppShell } from "@/components/layout/desktop-app-shell";
import {
  SettingsDesktopRedirect,
  SettingsMenuContent,
  SettingsPageContent,
} from "@/features/auth/components/settings-page-content";
import { listBlockedAuthors } from "@/features/auth/lib/blocked-authors-repository";
import { listIgnoredAuthors } from "@/features/auth/lib/ignored-authors-repository";
import { getViewerNotificationPreferences } from "@/features/notifications/lib/notifications-service";
import type {
  AccountSubsectionId,
  PrivacyAndSafetySubsectionId,
  SettingsSectionId,
} from "@/features/auth/lib/settings-navigation";
import type { SessionUser } from "@/features/auth/types";

type SettingsRouteScreenProps = {
  activeAccountSubsectionId?: AccountSubsectionId;
  activePrivacyAndSafetySubsectionId?: PrivacyAndSafetySubsectionId;
  activeSectionId: SettingsSectionId;
  currentUser: SessionUser;
};

type SettingsMenuRouteScreenProps = {
  activeAccountSubsectionId?: AccountSubsectionId;
  activePrivacyAndSafetySubsectionId?: PrivacyAndSafetySubsectionId;
  activeSectionId?: SettingsSectionId | null;
};

export function SettingsMenuRouteScreen({
  activeAccountSubsectionId,
  activePrivacyAndSafetySubsectionId,
  activeSectionId = null,
}: SettingsMenuRouteScreenProps) {
  return (
    <div className="surface-primary text-label-primary min-h-[100svh] min-[480px]:min-h-dvh">
      <SettingsDesktopRedirect />
      <AppHeader />

      <div className="min-[480px]:pt-[var(--app-header-height)]">
        <DesktopAppShell
          activeSection="settings"
          centerClassName="w-full max-w-[var(--app-shell-primary-column-width)]"
          fitCenterToContent
          showRightSidebar={false}
        >
          <SettingsMenuContent
            activeAccountSubsectionId={activeAccountSubsectionId}
            activePrivacyAndSafetySubsectionId={activePrivacyAndSafetySubsectionId}
            activeSectionId={activeSectionId}
          />
        </DesktopAppShell>
      </div>
    </div>
  );
}

export async function SettingsRouteScreen({
  activeAccountSubsectionId,
  activePrivacyAndSafetySubsectionId,
  activeSectionId,
  currentUser,
}: SettingsRouteScreenProps) {
  const [ignoredAuthors, blockedAuthors, notificationPreferences] = await Promise.all([
    listIgnoredAuthors(currentUser.id),
    listBlockedAuthors(currentUser.id),
    getViewerNotificationPreferences(currentUser),
  ]);

  return (
    <div className="surface-primary text-label-primary min-h-[100svh] min-[480px]:min-h-dvh">
      <AppHeader />

      <div className="min-[480px]:pt-[var(--app-header-height)]">
        <DesktopAppShell
          activeSection="settings"
          centerClassName="w-full max-w-[var(--app-shell-main-width)] min-[1140px]:w-[var(--app-shell-main-width)]"
          showRightSidebar={false}
        >
          <SettingsPageContent
            activeAccountSubsectionId={activeAccountSubsectionId}
            activePrivacyAndSafetySubsectionId={activePrivacyAndSafetySubsectionId}
            activeSectionId={activeSectionId}
            currentUser={currentUser}
            blockedAuthors={blockedAuthors}
            ignoredAuthors={ignoredAuthors}
            notificationPreferences={notificationPreferences}
          />
        </DesktopAppShell>
      </div>
    </div>
  );
}
