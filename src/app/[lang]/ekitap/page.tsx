import { notFound, redirect } from "next/navigation";
import { isLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/supabase/user";
import { loadInitialProject } from "@/lib/projects/server";
import { toShellUser } from "@/lib/app/identity";
import { hasActivePackageById } from "@/lib/credits/server";
import { getSidebarCollapsed } from "@/lib/app/prefs";
import { signOutAction } from "@/app/[lang]/auth-actions";
import AppShell, { type AppShellContext } from "@/components/app/AppShell";
import EkitapStudio from "@/components/publish/EkitapStudio";

export default async function EkitapPage({ params, searchParams }: PageProps<"/[lang]/ekitap">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();

  const user = await getCurrentUser();
  if (!user) redirect(`/${lang}/giris`);

  const dict = getDictionary(lang);
  const isTr = lang === "tr";
  const sp = await searchParams;
  const supabase = await createClient();
  const initialProject = await loadInitialProject(supabase, sp.project);
  const collapsed = await getSidebarCollapsed();
  const canExport = await hasActivePackageById(user.id, user.email);

  const meta = initialProject?.data.meta;
  const context: AppShellContext = {
    projectId: initialProject?.id,
    backHref: `/${lang}/projeler`,
    backLabel: isTr ? "Kitaplarım" : "My Books",
    title: meta?.title?.trim() || (isTr ? "E-kitap çalışması" : "E-book draft"),
    meta: meta?.author?.trim() || undefined,
    moduleLabel: isTr ? "E-kitap modülü" : "E-book module",
    savedLabel: initialProject ? (isTr ? "Otomatik kaydedilir" : "Auto-saved") : undefined,
  };

  return (
    <AppShell
      lang={lang}
      user={await toShellUser(user)}
      signOut={signOutAction.bind(null, lang)}
      active="ekitap"
      context={context}
      defaultCollapsed={collapsed}
    >
      <EkitapStudio
        key={initialProject?.id ?? "anon"}
        lang={lang}
        dict={dict}
        initialProject={initialProject}
        canExport={canExport}
      />
    </AppShell>
  );
}
