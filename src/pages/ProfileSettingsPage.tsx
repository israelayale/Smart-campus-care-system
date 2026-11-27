import React, { useState } from 'react';
import { Accessibility, CheckCircle2, Contrast, Moon, Sun } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { CAMPUS_DEPARTMENTS, FIELD_LIMITS } from '../types/campus';
import { PortalLayout } from '../components/PortalLayout';

export function ProfileSettingsPage() {
  const {
    profile,
    firebaseUser,
    effectiveRole,
    theme,
    toggleTheme,
    highContrast,
    screenReaderOptimized,
    toggleHighContrast,
    toggleScreenReaderOptimized,
    updateUserProfile,
  } = useAuth();

  const [fullName, setFullName] = useState(profile?.fullName || '');
  const [studentId, setStudentId] = useState(profile?.studentId || '');
  const [department, setDepartment] = useState(profile?.department || CAMPUS_DEPARTMENTS[0]);
  const [program, setProgram] = useState(profile?.program || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [residence, setResidence] = useState(profile?.residence || '');
  const [notifyEmail, setNotifyEmail] = useState(profile?.notifyEmail ?? true);
  const [notifySms, setNotifySms] = useState(profile?.notifySms ?? false);

  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [a11yNotice, setA11yNotice] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const handleToggleHighContrast = async () => {
    setErrorMsg('');
    try {
      await toggleHighContrast();
      setA11yNotice(
        !highContrast
          ? 'High-contrast mode enabled and saved to your profile.'
          : 'High-contrast mode turned off and saved to your profile.'
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to update high-contrast setting.');
    }
  };

  const handleToggleScreenReaderLayout = async () => {
    setErrorMsg('');
    try {
      await toggleScreenReaderOptimized();
      setA11yNotice(
        !screenReaderOptimized
          ? 'Screen-reader optimized linear layout enabled and saved.'
          : 'Standard multi-column layout restored and saved.'
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to update layout preference.');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSaved(false);
    setSaving(true);
    try {
      await updateUserProfile({
        fullName,
        studentId,
        department,
        program,
        phone,
        residence,
        notifyEmail,
        notifySms,
        highContrast,
        screenReaderOptimized,
      });
      setSaved(true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <PortalLayout
      title="Profile & Settings"
      subtitle="Manage your university identity details, alert preferences, and workspace appearance."
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <form
          onSubmit={handleSave}
          className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-8 space-y-5"
        >
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white pb-3 border-b border-slate-200 dark:border-slate-800">
            Campus Profile Information
          </h2>

          {saved && (
            <div className="p-3.5 rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/30 flex items-center gap-2 text-xs text-emerald-800 dark:text-emerald-200">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>Your profile and notification settings have been updated.</span>
            </div>
          )}

          {errorMsg && (
            <div className="p-3.5 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 text-xs text-red-700 dark:text-red-300">
              {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="prof-name" className="block text-xs font-semibold mb-1.5">Full Name</label>
              <input
                id="prof-name"
                type="text"
                required
                minLength={FIELD_LIMITS.fullName.min}
                maxLength={FIELD_LIMITS.fullName.max}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              />
            </div>

            <div>
              <label htmlFor="prof-id" className="block text-xs font-semibold mb-1.5">University ID</label>
              <input
                id="prof-id"
                type="text"
                required
                minLength={FIELD_LIMITS.studentId.min}
                maxLength={FIELD_LIMITS.studentId.max}
                value={studentId}
                onChange={(e) => setStudentId(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm font-mono bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="prof-dept" className="block text-xs font-semibold mb-1.5">Department</label>
              <select
                id="prof-dept"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              >
                {CAMPUS_DEPARTMENTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="prof-prog" className="block text-xs font-semibold mb-1.5">Program & Year</label>
              <input
                id="prof-prog"
                type="text"
                maxLength={FIELD_LIMITS.program.max}
                value={program}
                onChange={(e) => setProgram(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="prof-phone" className="block text-xs font-semibold mb-1.5">Phone Number</label>
              <input
                id="prof-phone"
                type="tel"
                maxLength={FIELD_LIMITS.phone.max}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              />
            </div>

            <div>
              <label htmlFor="prof-res" className="block text-xs font-semibold mb-1.5">Residence / Office</label>
              <input
                id="prof-res"
                type="text"
                maxLength={FIELD_LIMITS.residence.max}
                value={residence}
                onChange={(e) => setResidence(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              />
            </div>
          </div>

          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-3">
            <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300">Notification Preferences</h3>
            <label className="flex items-center gap-3 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={notifyEmail}
                onChange={(e) => setNotifyEmail(e.target.checked)}
                className="rounded border-slate-300"
              />
              <span>Email status updates when complaints, clearances, or documents change state</span>
            </label>
            <label className="flex items-center gap-3 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={notifySms}
                onChange={(e) => setNotifySms(e.target.checked)}
                className="rounded border-slate-300"
              />
              <span>Urgent campus safety and facility outage SMS alerts</span>
            </label>
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2.5 text-sm font-semibold bg-blue-800 dark:bg-blue-600 text-white rounded-lg hover:bg-blue-900 dark:hover:bg-blue-500 disabled:opacity-60 transition-colors"
            >
              {saving ? 'Saving Changes...' : 'Save Settings'}
            </button>
          </div>
        </form>

        <aside className="lg:col-span-4 space-y-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-3 text-xs">
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              Account Access Summary
            </h2>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              <div className="py-2.5 flex justify-between gap-2">
                <span className="text-slate-500 dark:text-slate-400">Verified Email</span>
                <span className="font-medium text-slate-900 dark:text-white truncate">{firebaseUser?.email}</span>
              </div>
              <div className="py-2.5 flex justify-between gap-2">
                <span className="text-slate-500 dark:text-slate-400">Assigned Role</span>
                <span className="font-semibold capitalize text-slate-900 dark:text-white">{effectiveRole}</span>
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-3">
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              Display Theme
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Switch between light academic paper and dark slate mode.
            </p>
            <button
              type="button"
              onClick={toggleTheme}
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4 shrink-0" aria-hidden="true" /> : <Moon className="w-4 h-4 shrink-0" aria-hidden="true" />}
              <span>{theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}</span>
            </button>
          </div>

          <section
            aria-labelledby="a11y-settings-heading"
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4"
          >
            <div className="flex items-center gap-2">
              <Accessibility className="w-4 h-4 text-blue-800 dark:text-blue-400 shrink-0" aria-hidden="true" />
              <h2
                id="a11y-settings-heading"
                className="font-display text-sm font-semibold text-slate-900 dark:text-white"
              >
                Accessibility &amp; Inclusive Layout
              </h2>
            </div>

            {a11yNotice && (
              <div
                role="status"
                aria-live="polite"
                className="p-2.5 rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/30 text-xs text-emerald-800 dark:text-emerald-200"
              >
                {a11yNotice}
              </div>
            )}

            <div className="space-y-4">
              <div className="flex items-start justify-between gap-3 pt-1">
                <div className="space-y-1">
                  <div className="flex items-center gap-1.5">
                    <Contrast className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300 shrink-0" aria-hidden="true" />
                    <span id="hc-label" className="text-xs font-semibold text-slate-900 dark:text-white">
                      High-Contrast Mode
                    </span>
                  </div>
                  <p id="hc-desc" className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    Maximizes foreground contrast, strengthens borders, underlines inline links, and widens focus outlines.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={highContrast}
                  aria-labelledby="hc-label"
                  aria-describedby="hc-desc"
                  onClick={() => void handleToggleHighContrast()}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 transition-colors ${
                    highContrast
                      ? 'bg-blue-800 border-blue-800 dark:bg-yellow-300 dark:border-yellow-300'
                      : 'bg-slate-200 border-slate-300 dark:bg-slate-700 dark:border-slate-600'
                  }`}
                >
                  <span className="sr-only">Toggle High-Contrast Mode</span>
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none inline-block h-4 w-4 rounded-full shadow-sm transition-transform ${
                      highContrast
                        ? 'translate-x-5 bg-white dark:bg-slate-950'
                        : 'translate-x-0.5 bg-white dark:bg-slate-200'
                    }`}
                  />
                </button>
              </div>

              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <span id="sr-label" className="text-xs font-semibold text-slate-900 dark:text-white block">
                    Screen-Reader Optimized Layout
                  </span>
                  <p id="sr-desc" className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    Enforces a single-column linear reading order, reveals landmark jump links, disables motion, and announces route changes.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={screenReaderOptimized}
                  aria-labelledby="sr-label"
                  aria-describedby="sr-desc"
                  onClick={() => void handleToggleScreenReaderLayout()}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 transition-colors ${
                    screenReaderOptimized
                      ? 'bg-blue-800 border-blue-800 dark:bg-yellow-300 dark:border-yellow-300'
                      : 'bg-slate-200 border-slate-300 dark:bg-slate-700 dark:border-slate-600'
                  }`}
                >
                  <span className="sr-only">Toggle Screen-Reader Optimized Layout</span>
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none inline-block h-4 w-4 rounded-full shadow-sm transition-transform ${
                      screenReaderOptimized
                        ? 'translate-x-5 bg-white dark:bg-slate-950'
                        : 'translate-x-0.5 bg-white dark:bg-slate-200'
                    }`}
                  />
                </button>
              </div>
            </div>
          </section>
        </aside>
      </div>
    </PortalLayout>
  );
}
