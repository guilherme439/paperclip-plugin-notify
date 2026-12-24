import type { PluginSettingsPageProps } from "@paperclipai/plugin-sdk/ui";
import { useEffect, useState } from "react";
import { type Loaded, load } from "./paperclip.ts";
import { SettingsForm } from "./settings-form.tsx";
import { STYLES } from "./styles.ts";

/** What Paperclip shows in the plugin's settings, in place of its own form. */
export function SettingsPage({ context: { companyId, companyPrefix } }: PluginSettingsPageProps) {
  if (!companyId) return null;
  return (
    <div className="notify">
      <style>{STYLES}</style>
      <CompanySettings key={companyId} companyId={companyId} secretsPage={`/${companyPrefix}/company/settings/secrets`} />
    </div>
  );
}

function CompanySettings({ companyId, secretsPage }: { companyId: string; secretsPage: string }) {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    load(companyId).then(setLoaded, (refusal: Error) => setError(refusal.message));
  }, [companyId]);

  if (error) return <p role="alert" className="notify-problem">The settings did not load. {error}</p>;
  if (!loaded) return <p className="notify-quiet">Loading</p>;
  return <SettingsForm companyId={companyId} secretsPage={secretsPage} {...loaded} />;
}
