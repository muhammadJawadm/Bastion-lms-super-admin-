import { useState } from "react";
import { PageHeader } from "../components/ui/PageHeader";
import { SendNotificationForm } from "../components/notifications/SendNotificationForm";
import { PushHistory } from "../components/notifications/PushHistory";
import { useCompanyNames } from "../lib/useApi";

// Pushes are sent by the backend (Firebase Cloud Messaging). This page only
// calls our API and never talks to Firebase directly.
export default function Notifications() {
  const { companies, names } = useCompanyNames();
  const [refreshKey, setRefreshKey] = useState(0);

  return (
    <div className="space-y-6">
      <PageHeader title="Notifications" subtitle="Send push and in-app notifications to mobile users, and see what's been sent." />
      <SendNotificationForm companies={companies} companyNames={names} onSent={() => setRefreshKey((k) => k + 1)} />
      {/* Remounts after each send: refetches and returns to page 1, where the newest send is. */}
      <PushHistory key={refreshKey} />
    </div>
  );
}
