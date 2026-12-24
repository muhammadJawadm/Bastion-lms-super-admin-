import { useState } from "react";
import { Tabs } from "../components/ui/Tabs";
import { Alert } from "../components/ui/States";
import { SuperAdminsPanel } from "../components/settings/SuperAdminsPanel";

const inputClass =
  "w-full cursor-not-allowed bg-gray-50 opacity-70 rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-800 outline-none transition-all focus:border-blue-500 focus:ring-2 focus:ring-blue-100";

export default function Settings() {
  const [tab, setTab] = useState("super-admins");

  // General is still mock — the backend has no platform-settings API yet.
  // So it is shown read-only: nothing here can be edited or "saved" until it does.
  const defaultLanguage = "English";
  const defaultExpiry = "12 months";
  const notifyEmail = "admin@bastionlms.com";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Settings</h1>
        <p className="mt-1 text-sm text-gray-500">Super Admin accounts and platform-wide defaults.</p>
      </div>

      <Tabs
        tabs={[
          { key: "super-admins", label: "Super Admins" },
          { key: "general",      label: "General" },
        ]}
        active={tab}
        onChange={setTab}
      />

      {tab === "super-admins" && <SuperAdminsPanel />}

      {tab === "general" && (
        <>
          <Alert variant="warning">
            <span className="font-semibold">Read-only preview.</span> These are sample values. The backend has no platform-settings API yet, so nothing here can be changed or saved.
          </Alert>

          <div className="max-w-3xl rounded-xl border border-gray-100 bg-white p-6 shadow-sm">
            <h2 className="text-base font-semibold text-gray-900">Default Course &amp; Template Settings</h2>
            <p className="mt-0.5 text-xs text-gray-400">Applied to every new course and template unless overridden.</p>
            <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-gray-600">Default Certificate Expiry</label>
                <select value={defaultExpiry} disabled aria-disabled="true" className={inputClass}>
                  {["12 months", "24 months", "36 months", "Never"].map((v) => <option key={v}>{v}</option>)}
                </select>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-gray-600">Default Language</label>
                <select value={defaultLanguage} disabled aria-disabled="true" className={inputClass}>
                  {["English", "Spanish", "Bilingual (English + Spanish)"].map((v) => <option key={v}>{v}</option>)}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-xs font-semibold text-gray-600">Admin Notification Email</label>
                <input type="email" value={notifyEmail} readOnly disabled aria-disabled="true" className={inputClass} />
              </div>
            </div>
          </div>

        </>
      )}
    </div>
  );
}
