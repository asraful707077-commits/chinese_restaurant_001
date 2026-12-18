import { Database, Download, Plus, Save, ShieldCheck, Upload } from 'lucide-react';
import { useEffect, useState, type ChangeEvent } from 'react';
import { apiRequest, getAdminToken } from '../../../lib/api';
import { downloadCsv, downloadJson, formatShortDate } from '../../../lib/exportUtils';
import type {
  AuditLogEntry,
  Permission,
  RestaurantSettings,
  RoleDefinition,
  StaffUser,
} from '../../../types';
import { ExportButtons, ModuleHeader, StatusBadge, getAdminClasses } from '../AdminPrimitives';

const ALL_PERMS: { id: Permission; label: string }[] = [
  { id: 'dashboard.view', label: 'Dashboard View' },
  { id: 'analytics.view', label: 'Analytics' },
  { id: 'orders.manage', label: 'Orders' },
  { id: 'kitchen.manage', label: 'Kitchen KDS' },
  { id: 'tables.manage', label: 'Tables & Res.' },
  { id: 'menu.manage', label: 'Menu Items' },
  { id: 'inventory.manage', label: 'Inventory' },
  { id: 'customers.manage', label: 'Customers' },
  { id: 'marketing.manage', label: 'Marketing' },
  { id: 'cms.edit', label: 'CMS Edit' },
  { id: 'cms.publish', label: 'CMS Publish' },
  { id: 'design.manage', label: 'Design & Themes' },
  { id: 'finance.view', label: 'Finance View' },
  { id: 'finance.manage', label: 'Finance Manage' },
  { id: 'staff.manage', label: 'Staff & Roles' },
  { id: 'settings.manage', label: 'Settings' },
  { id: 'backup.manage', label: 'Backup' },
  { id: 'audit.view', label: 'Audit Logs' },
];

export function SystemModule({
  view,
  settings,
  staffUsers,
  roles,
  auditLogs,
  dark,
  onReload,
  onSettingsUpdated,
}: {
  view:
    | 'sys-general'
    | 'sys-info'
    | 'sys-hours'
    | 'sys-delivery'
    | 'sys-payment'
    | 'sys-notifs'
    | 'sys-staff'
    | 'sys-perms'
    | 'sys-security'
    | 'sys-backup'
    | 'system-audit';
  settings: RestaurantSettings;
  staffUsers: StaffUser[];
  roles: RoleDefinition[];
  auditLogs: AuditLogEntry[];
  dark: boolean;
  onReload: () => Promise<void>;
  onSettingsUpdated: () => void;
}) {
  const cls = getAdminClasses(dark);
  const [form, setForm] = useState<RestaurantSettings>(settings);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [newStaff, setNewStaff] = useState({ name: '', email: '', title: '', roleId: roles[1]?.id ?? 'kitchen_staff', password: '' });

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  const flash = (text: string) => {
    setMsg(text);
    setErr('');
    window.setTimeout(() => setMsg(''), 3500);
  };

  const saveSettings = async () => {
    setSaving(true);
    setErr('');
    try {
      await apiRequest('/api/admin/settings', {
        method: 'PUT',
        auth: 'admin',
        body: JSON.stringify(form),
      });
      flash('Settings saved and synced to the storefront.');
      await onReload();
      onSettingsUpdated();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Unable to save settings.');
    } finally {
      setSaving(false);
    }
  };

  const createStaff = async () => {
    setErr('');
    try {
      await apiRequest('/api/admin/staff', {
        method: 'POST',
        auth: 'admin',
        body: JSON.stringify(newStaff),
      });
      setNewStaff({ name: '', email: '', title: '', roleId: roles[1]?.id ?? 'kitchen_staff', password: '' });
      flash('Staff account created.');
      await onReload();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not create staff user.');
    }
  };

  const toggleStaffActive = async (staff: StaffUser) => {
    await apiRequest(`/api/admin/staff/${staff.id}`, {
      method: 'PATCH',
      auth: 'admin',
      body: JSON.stringify({ active: !staff.active }),
    });
    await onReload();
  };

  const changeStaffRole = async (staffId: string, roleId: string) => {
    await apiRequest(`/api/admin/staff/${staffId}`, {
      method: 'PATCH',
      auth: 'admin',
      body: JSON.stringify({ roleId }),
    });
    flash('Role updated.');
    await onReload();
  };

  const toggleRolePermission = async (role: RoleDefinition, perm: Permission) => {
    if (role.id === 'super_admin') return;
    const has = role.permissions.includes(perm);
    const next = has ? role.permissions.filter((p) => p !== perm) : [...role.permissions, perm];
    await apiRequest(`/api/admin/roles/${role.id}`, {
      method: 'PUT',
      auth: 'admin',
      body: JSON.stringify({ permissions: next }),
    });
    await onReload();
  };

  const exportBackup = async () => {
    setErr('');
    try {
      const token = getAdminToken();
      const res = await fetch('/api/admin/backup/export', {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error('Backup export denied or failed.');
      const data = await res.json();
      downloadJson(`qingshi-backup-${new Date().toISOString().slice(0, 10)}`, data);
      flash('Database backup exported.');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Export failed.');
    }
  };

  const restoreBackupFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setErr('');
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      await apiRequest('/api/admin/backup/restore', {
        method: 'POST',
        auth: 'admin',
        body: JSON.stringify({ backup: parsed }),
      });
      flash('Backup restored successfully.');
      await onReload();
      onSettingsUpdated();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Invalid backup archive.');
    } finally {
      event.target.value = '';
    }
  };

  if (view === 'system-audit') {
    return (
      <div className="space-y-6">
        <ModuleHeader
          title="Activity & Audit Logs"
          description="Immutable log of staff sign-ins, menu changes, refunds, inventory adjustments, and CMS publishes."
          dark={dark}
          actions={
            <ExportButtons
              dark={dark}
              onCsv={() =>
                downloadCsv(
                  'qingshi-audit-logs',
                  ['Time', 'Actor', 'Role', 'Action', 'Module', 'Summary'],
                  auditLogs.map((l) => [l.createdAt, l.actorName, l.actorRole, l.action, l.module, l.summary])
                )
              }
            />
          }
        />
        <div className={`rounded-2xl border overflow-hidden ${cls.panel}`}>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className={dark ? 'bg-[#172022] text-[#8ea09a]' : 'bg-[#f8faf9] text-[#5b6b65]'}>
                <tr>
                  <th className="text-left font-medium px-4 py-3">Date</th>
                  <th className="text-left font-medium px-4 py-3">Actor</th>
                  <th className="text-left font-medium px-4 py-3">Role</th>
                  <th className="text-left font-medium px-4 py-3">Module</th>
                  <th className="text-left font-medium px-4 py-3">Action</th>
                  <th className="text-left font-medium px-4 py-3">Summary</th>
                </tr>
              </thead>
              <tbody className={`divide-y ${cls.divider}`}>
                {auditLogs.map((log) => (
                  <tr key={log.id} className={cls.rowHover}>
                    <td className={`px-4 py-3 whitespace-nowrap ${cls.muted}`}>{formatShortDate(log.createdAt)}</td>
                    <td className="px-4 py-3 font-medium">{log.actorName}</td>
                    <td className={`px-4 py-3 ${cls.muted}`}>{log.actorRole}</td>
                    <td className="px-4 py-3">{log.module}</td>
                    <td className="px-4 py-3 font-mono-num text-[11px]">{log.action}</td>
                    <td className="px-4 py-3">{log.summary}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  if (view === 'sys-staff') {
    return (
      <div className="space-y-6">
        <ModuleHeader
          title="Users & Roles"
          description="Create staff sign-in accounts with hashed passwords and assign least-privilege operational roles."
          dark={dark}
        />
        {msg && <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-xs text-emerald-600 dark:text-emerald-400">{msg}</div>}
        {err && <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2 text-xs text-rose-500">{err}</div>}

        <div className={`rounded-2xl border p-5 space-y-4 ${cls.panel}`}>
          <h3 className="text-sm font-semibold">Add Staff Account</h3>
          <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
            <input
              type="text"
              placeholder="Full name"
              value={newStaff.name}
              onChange={(e) => setNewStaff({ ...newStaff, name: e.target.value })}
              className={`rounded-xl border px-3 py-2 text-xs outline-none ${cls.input}`}
            />
            <input
              type="email"
              placeholder="staff@domain.com"
              value={newStaff.email}
              onChange={(e) => setNewStaff({ ...newStaff, email: e.target.value })}
              className={`rounded-xl border px-3 py-2 text-xs outline-none ${cls.input}`}
            />
            <input
              type="text"
              placeholder="Title (e.g. Sous Chef)"
              value={newStaff.title}
              onChange={(e) => setNewStaff({ ...newStaff, title: e.target.value })}
              className={`rounded-xl border px-3 py-2 text-xs outline-none ${cls.input}`}
            />
            <select
              value={newStaff.roleId}
              onChange={(e) => setNewStaff({ ...newStaff, roleId: e.target.value })}
              className={`rounded-xl border px-3 py-2 text-xs outline-none ${cls.input}`}
            >
              {roles.map((r) => (
                <option key={r.id} value={r.id}>{r.name}</option>
              ))}
            </select>
            <input
              type="password"
              placeholder="Password (8+ chars)"
              value={newStaff.password}
              onChange={(e) => setNewStaff({ ...newStaff, password: e.target.value })}
              className={`rounded-xl border px-3 py-2 text-xs outline-none ${cls.input}`}
            />
          </div>
          <div className="flex justify-end">
            <button
              type="button"
              onClick={createStaff}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-medium cursor-pointer ${cls.btnPrimary}`}
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Create Account</span>
            </button>
          </div>
        </div>

        <div className={`rounded-2xl border overflow-hidden ${cls.panel}`}>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className={dark ? 'bg-[#172022] text-[#8ea09a]' : 'bg-[#f8faf9] text-[#5b6b65]'}>
                <tr>
                  <th className="text-left font-medium px-4 py-3">Staff Member</th>
                  <th className="text-left font-medium px-4 py-3">Title</th>
                  <th className="text-left font-medium px-4 py-3">Role</th>
                  <th className="text-left font-medium px-4 py-3">Status</th>
                  <th className="text-right font-medium px-4 py-3">Action</th>
                </tr>
              </thead>
              <tbody className={`divide-y ${cls.divider}`}>
                {staffUsers.map((st) => (
                  <tr key={st.id} className={cls.rowHover}>
                    <td className="px-4 py-3">
                      <div className="font-medium">{st.name}</div>
                      <div className={`text-[11px] ${cls.muted}`}>{st.email}</div>
                    </td>
                    <td className={`px-4 py-3 ${cls.muted}`}>{st.title}</td>
                    <td className="px-4 py-3">
                      <select
                        value={st.roleId}
                        onChange={(e) => changeStaffRole(st.id, e.target.value)}
                        className={`rounded-lg border px-2 py-1 text-[11px] outline-none ${cls.input}`}
                      >
                        {roles.map((r) => (
                          <option key={r.id} value={r.id}>{r.name}</option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-3"><StatusBadge status={st.active ? 'Active' : 'Inactive'} /></td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => toggleStaffActive(st)}
                        className={`rounded-lg border px-2.5 py-1 text-[11px] cursor-pointer ${cls.btnSecondary}`}
                      >
                        {st.active ? 'Deactivate' : 'Activate'}
                      </button>
                    </td>
                  </tr>
                ))}
                {staffUsers.length === 0 && (
                  <tr>
                    <td colSpan={5} className={`px-4 py-8 text-center ${cls.muted}`}>
                      No additional staff accounts yet. Only the Super Admin passcode is currently active.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  if (view === 'sys-perms') {
    return (
      <div className="space-y-6">
        <ModuleHeader
          title="Permissions Matrix"
          description="Granular server-enforced access control across all 7 operational roles."
          dark={dark}
        />
        <div className={`rounded-2xl border overflow-hidden ${cls.panel}`}>
          <div className="overflow-x-auto">
            <table className="w-full text-[11px]">
              <thead className={dark ? 'bg-[#172022] text-[#8ea09a]' : 'bg-[#f8faf9] text-[#5b6b65]'}>
                <tr>
                  <th className="text-left font-medium px-3 py-3 sticky left-0 bg-inherit">Permission</th>
                  {roles.map((r) => (
                    <th key={r.id} className="text-center font-medium px-3 py-3 whitespace-nowrap">
                      {r.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className={`divide-y ${cls.divider}`}>
                {ALL_PERMS.map((perm) => (
                  <tr key={perm.id} className={cls.rowHover}>
                    <td className="px-3 py-2.5 font-medium whitespace-nowrap sticky left-0 bg-inherit">
                      {perm.label}
                    </td>
                    {roles.map((r) => {
                      const checked = r.id === 'super_admin' || r.permissions.includes(perm.id);
                      return (
                        <td key={r.id} className="px-3 py-2.5 text-center">
                          <input
                            type="checkbox"
                            checked={checked}
                            disabled={r.id === 'super_admin'}
                            onChange={() => toggleRolePermission(r, perm.id)}
                            className="h-3.5 w-3.5 accent-[#1d453c] cursor-pointer disabled:opacity-60"
                          />
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  if (view === 'sys-backup') {
    return (
      <div className="space-y-6">
        <ModuleHeader
          title="Database & Backup"
          description="Export a portable JSON archive of your menu, CMS, themes, inventory, and settings, or restore a prior snapshot."
          dark={dark}
        />
        {msg && <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-xs text-emerald-600 dark:text-emerald-400">{msg}</div>}
        {err && <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2 text-xs text-rose-500">{err}</div>}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className={`rounded-2xl border p-6 space-y-4 ${cls.panel}`}>
            <div className="flex items-center gap-2.5">
              <div className="h-10 w-10 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                <Database className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-sm font-semibold">Export Backup Archive</h3>
                <p className={`text-[11px] ${cls.muted}`}>Downloads complete JSON snapshot excluding password hashes.</p>
              </div>
            </div>
            <button
              type="button"
              onClick={exportBackup}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-medium cursor-pointer ${cls.btnPrimary}`}
            >
              <Download className="h-3.5 w-3.5" />
              <span>Download JSON Backup</span>
            </button>
          </div>

          <div className={`rounded-2xl border p-6 space-y-4 ${cls.panel}`}>
            <div className="flex items-center gap-2.5">
              <div className="h-10 w-10 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                <Upload className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-sm font-semibold">Restore from Snapshot</h3>
                <p className={`text-[11px] ${cls.muted}`}>Overwrites menu, CMS, themes, and settings from a valid backup file.</p>
              </div>
            </div>
            <label className={`inline-flex items-center gap-1.5 rounded-xl border px-4 py-2.5 text-xs font-medium cursor-pointer ${cls.btnSecondary}`}>
              <Upload className="h-3.5 w-3.5" />
              <span>Choose Backup JSON</span>
              <input type="file" accept="application/json,.json" onChange={restoreBackupFile} className="hidden" />
            </label>
          </div>
        </div>
      </div>
    );
  }

  // Settings pages
  const paymentMethods = form.paymentMethods ?? { cardOnline: true, payAtPickup: true, cashOnDelivery: true };
  const notifPrefs = form.notificationPrefs ?? {
    newOrders: true,
    cancelledOrders: true,
    newReservations: true,
    lowStock: true,
    newReviews: true,
    refundRequests: true,
  };
  const securitySettings = form.securitySettings ?? {
    sessionTimeoutHours: 12,
    requireStrongPasswords: true,
    auditRetentionDays: 90,
  };

  return (
    <div className="space-y-6">
      <ModuleHeader
        title={
          view === 'sys-info'
            ? 'Restaurant Info'
            : view === 'sys-hours'
            ? 'Opening Hours'
            : view === 'sys-delivery'
            ? 'Delivery Settings'
            : view === 'sys-payment'
            ? 'Payment Settings'
            : view === 'sys-notifs'
            ? 'Notification Preferences'
            : view === 'sys-security'
            ? 'Security Policies'
            : 'General Settings'
        }
        description="Core configuration synchronized directly with the live ordering engine and customer storefront."
        dark={dark}
        actions={
          <button
            type="button"
            disabled={saving}
            onClick={saveSettings}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-medium cursor-pointer disabled:opacity-60 ${cls.btnPrimary}`}
          >
            <Save className="h-3.5 w-3.5" />
            <span>{saving ? 'Saving...' : 'Save Settings'}</span>
          </button>
        }
      />

      {msg && <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-xs text-emerald-600 dark:text-emerald-400">{msg}</div>}
      {err && <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2 text-xs text-rose-500">{err}</div>}

      {(view === 'sys-general' || view === 'sys-info') && (
        <div className={`rounded-2xl border p-5 space-y-4 ${cls.panel}`}>
          <h3 className="text-sm font-semibold">Brand & Contact Identity</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="space-y-1 block">
              <span className={`text-[11px] ${cls.muted}`}>Restaurant Name</span>
              <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${cls.input}`} />
            </label>
            <label className="space-y-1 block">
              <span className={`text-[11px] ${cls.muted}`}>Chinese Mark</span>
              <input value={form.chineseName} onChange={(e) => setForm({ ...form, chineseName: e.target.value })} className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${cls.input}`} />
            </label>
            <label className="space-y-1 block md:col-span-2">
              <span className={`text-[11px] ${cls.muted}`}>Tagline</span>
              <input value={form.tagline} onChange={(e) => setForm({ ...form, tagline: e.target.value })} className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${cls.input}`} />
            </label>
            <label className="space-y-1 block">
              <span className={`text-[11px] ${cls.muted}`}>Phone</span>
              <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${cls.input}`} />
            </label>
            <label className="space-y-1 block">
              <span className={`text-[11px] ${cls.muted}`}>Email</span>
              <input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${cls.input}`} />
            </label>
            <label className="space-y-1 block md:col-span-2">
              <span className={`text-[11px] ${cls.muted}`}>Address</span>
              <input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${cls.input}`} />
            </label>
            <label className="space-y-1 block">
              <span className={`text-[11px] ${cls.muted}`}>Currency Symbol</span>
              <input value={form.currencySymbol} onChange={(e) => setForm({ ...form, currencySymbol: e.target.value })} className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${cls.input}`} />
            </label>
            <label className="space-y-1 block">
              <span className={`text-[11px] ${cls.muted}`}>Tax Rate (e.g. 0.088 for 8.8%)</span>
              <input
                type="number"
                step="0.001"
                value={form.taxRate}
                onChange={(e) => setForm({ ...form, taxRate: Number(e.target.value) })}
                className={`w-full rounded-xl border px-3 py-2 text-xs font-mono-num outline-none ${cls.input}`}
              />
            </label>
          </div>
        </div>
      )}

      {(view === 'sys-general' || view === 'sys-hours') && (
        <div className={`rounded-2xl border p-5 space-y-4 ${cls.panel}`}>
          <h3 className="text-sm font-semibold">4-Period Service Hours</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {(['morning', 'afternoon', 'evening', 'night'] as const).map((period) => (
              <label key={period} className="space-y-1 block">
                <span className={`text-[11px] capitalize ${cls.muted}`}>{period} Service</span>
                <input
                  value={form.hours[period]}
                  onChange={(e) => setForm({ ...form, hours: { ...form.hours, [period]: e.target.value } })}
                  className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${cls.input}`}
                />
              </label>
            ))}
          </div>
        </div>
      )}

      {(view === 'sys-general' || view === 'sys-delivery') && (
        <div className={`rounded-2xl border p-5 space-y-4 ${cls.panel}`}>
          <h3 className="text-sm font-semibold">Delivery & Prep Rules</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <label className="space-y-1 block">
              <span className={`text-[11px] ${cls.muted}`}>Delivery Fee ({form.currencySymbol})</span>
              <input
                type="number"
                step="0.5"
                value={form.deliveryFee}
                onChange={(e) => setForm({ ...form, deliveryFee: Number(e.target.value) })}
                className={`w-full rounded-xl border px-3 py-2 text-xs font-mono-num outline-none ${cls.input}`}
              />
            </label>
            <label className="space-y-1 block">
              <span className={`text-[11px] ${cls.muted}`}>Free Delivery Threshold</span>
              <input
                type="number"
                step="1"
                value={form.freeDeliveryThreshold}
                onChange={(e) => setForm({ ...form, freeDeliveryThreshold: Number(e.target.value) })}
                className={`w-full rounded-xl border px-3 py-2 text-xs font-mono-num outline-none ${cls.input}`}
              />
            </label>
            <label className="space-y-1 block">
              <span className={`text-[11px] ${cls.muted}`}>Delivery Radius (km)</span>
              <input
                type="number"
                value={form.deliveryRadiusKm ?? 8}
                onChange={(e) => setForm({ ...form, deliveryRadiusKm: Number(e.target.value) })}
                className={`w-full rounded-xl border px-3 py-2 text-xs font-mono-num outline-none ${cls.input}`}
              />
            </label>
            <label className="space-y-1 block">
              <span className={`text-[11px] ${cls.muted}`}>Minimum Delivery Order</span>
              <input
                type="number"
                value={form.minDeliveryOrder ?? 25}
                onChange={(e) => setForm({ ...form, minDeliveryOrder: Number(e.target.value) })}
                className={`w-full rounded-xl border px-3 py-2 text-xs font-mono-num outline-none ${cls.input}`}
              />
            </label>
            <label className="space-y-1 block">
              <span className={`text-[11px] ${cls.muted}`}>Average Kitchen Prep (min)</span>
              <input
                type="number"
                value={form.avgPrepMinutes ?? 24}
                onChange={(e) => setForm({ ...form, avgPrepMinutes: Number(e.target.value) })}
                className={`w-full rounded-xl border px-3 py-2 text-xs font-mono-num outline-none ${cls.input}`}
              />
            </label>
          </div>
        </div>
      )}

      {view === 'sys-payment' && (
        <div className={`rounded-2xl border p-5 space-y-3 ${cls.panel}`}>
          <h3 className="text-sm font-semibold">Accepted Checkout Methods</h3>
          {([
            ['cardOnline', 'Online Card Checkout (Sandbox)'],
            ['payAtPickup', 'Pay at Pickup Counter'],
            ['cashOnDelivery', 'Cash on Delivery'],
          ] as const).map(([key, label]) => (
            <label key={key} className="flex items-center gap-2.5 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={paymentMethods[key]}
                onChange={(e) => setForm({ ...form, paymentMethods: { ...paymentMethods, [key]: e.target.checked } })}
                className="h-4 w-4 accent-[#1d453c]"
              />
              <span>{label}</span>
            </label>
          ))}
        </div>
      )}

      {view === 'sys-notifs' && (
        <div className={`rounded-2xl border p-5 space-y-3 ${cls.panel}`}>
          <h3 className="text-sm font-semibold">Real-Time Admin Alerts</h3>
          {([
            ['newOrders', 'New incoming orders'],
            ['cancelledOrders', 'Cancelled orders'],
            ['newReservations', 'New dining reservations'],
            ['lowStock', 'Low inventory stock alerts'],
            ['newReviews', 'New guest reviews awaiting moderation'],
            ['refundRequests', 'Refund activity alerts'],
          ] as const).map(([key, label]) => (
            <label key={key} className="flex items-center gap-2.5 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={notifPrefs[key]}
                onChange={(e) => setForm({ ...form, notificationPrefs: { ...notifPrefs, [key]: e.target.checked } })}
                className="h-4 w-4 accent-[#1d453c]"
              />
              <span>{label}</span>
            </label>
          ))}
        </div>
      )}

      {view === 'sys-security' && (
        <div className={`rounded-2xl border p-5 space-y-4 ${cls.panel}`}>
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-emerald-500" />
            <h3 className="text-sm font-semibold">Security & Session Governance</h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="space-y-1 block">
              <span className={`text-[11px] ${cls.muted}`}>Session Timeout (hours)</span>
              <input
                type="number"
                min={1}
                max={72}
                value={securitySettings.sessionTimeoutHours}
                onChange={(e) =>
                  setForm({
                    ...form,
                    securitySettings: { ...securitySettings, sessionTimeoutHours: Number(e.target.value) },
                  })
                }
                className={`w-full rounded-xl border px-3 py-2 text-xs font-mono-num outline-none ${cls.input}`}
              />
            </label>
            <label className="space-y-1 block">
              <span className={`text-[11px] ${cls.muted}`}>Audit Retention (days)</span>
              <input
                type="number"
                min={7}
                max={3650}
                value={securitySettings.auditRetentionDays}
                onChange={(e) =>
                  setForm({
                    ...form,
                    securitySettings: { ...securitySettings, auditRetentionDays: Number(e.target.value) },
                  })
                }
                className={`w-full rounded-xl border px-3 py-2 text-xs font-mono-num outline-none ${cls.input}`}
              />
            </label>
          </div>
          <label className="flex items-center gap-2.5 text-xs cursor-pointer">
            <input
              type="checkbox"
              checked={securitySettings.requireStrongPasswords}
              onChange={(e) =>
                setForm({
                  ...form,
                  securitySettings: { ...securitySettings, requireStrongPasswords: e.target.checked },
                })
              }
              className="h-4 w-4 accent-[#1d453c]"
            />
            <span>Enforce strong staff passwords (minimum 8 characters)</span>
          </label>
        </div>
      )}
    </div>
  );
}
