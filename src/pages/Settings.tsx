import { useState } from "react";
import { Tabs } from "../components/ui/Tabs";
import { SuperAdminsPanel } from "../components/settings/SuperAdminsPanel";


export default function Settings() {
  const [tab, setTab] = useState("super-admins");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Settings</h1>
        <p className="mt-1 text-sm text-gray-500">Super Admin accounts and platform-wide defaults.</p>
      </div>

      <Tabs
        tabs={[
          { key: "super-admins", label: "Super Admins" },
        ]}
        active={tab}
        onChange={setTab}
      />

      {tab === "super-admins" && <SuperAdminsPanel />}

    </div>
  );
}
