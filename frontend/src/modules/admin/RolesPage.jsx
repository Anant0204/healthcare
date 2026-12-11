import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Save } from 'lucide-react';
import { fetchPermissions, fetchRoles, updateRolePermissions } from '@/services/adminService';
import { useAuth } from '@/hooks/useAuth';
import { PageHeader } from '@/components/common/PageHeader';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

export function RolesPage() {
  const { isDemoMode } = useAuth();
  const [roles, setRoles] = useState([]);
  const [permissions, setPermissions] = useState([]);
  const [selectedRoleId, setSelectedRoleId] = useState('');
  const [selectedKeys, setSelectedKeys] = useState(new Set());
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const [rolesData, permsData] = await Promise.all([fetchRoles(), fetchPermissions()]);
      setRoles(rolesData);
      setPermissions(permsData);
      if (rolesData.length > 0) {
        const target = rolesData.find((r) => r.id === selectedRoleId) || rolesData[0];
        setSelectedRoleId(target.id);
        setSelectedKeys(new Set(target.permissions.map((p) => p.key)));
      }
    } catch (err) {
      setError(err.message || 'Failed to load roles and permissions.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSelectRole = (role) => {
    setSelectedRoleId(role.id);
    setSelectedKeys(new Set(role.permissions.map((p) => p.key)));
    setSuccess('');
    setError('');
  };

  const togglePermission = (key) => {
    setSelectedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  };

  const handleSave = async () => {
    if (!selectedRoleId) return;
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      await updateRolePermissions(selectedRoleId, {
        permissionKeys: Array.from(selectedKeys),
      });
      setSuccess('Role permissions updated.');
      await loadData();
    } catch (err) {
      setError(err.message || 'Could not update role permissions.');
    } finally {
      setSaving(false);
    }
  };

  const activeRole = roles.find((r) => r.id === selectedRoleId);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Roles & Permissions"
        description="Configure provisional roles and module-level access permissions."
        badge={<Badge variant="teal">Admin Area</Badge>}
        actions={
          <Link to="/admin/users">
            <Button variant="outline" size="sm">User Management</Button>
          </Link>
        }
      />

      {error && (
        <div role="alert" className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div role="status" className="flex items-start gap-2 rounded-lg border border-teal-200 bg-teal-50 p-3 text-sm text-teal-800">
          <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{success}</span>
        </div>
      )}

      {loading ? (
        <p className="text-sm text-slate-500">Loading roles and permissions...</p>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-1">
            <CardHeader>
              <CardTitle>Roles</CardTitle>
              <CardDescription>Select a role to inspect or update permissions.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {roles.map((role) => (
                <button
                  key={role.id}
                  type="button"
                  onClick={() => handleSelectRole(role)}
                  className={`w-full rounded-lg border p-3 text-left transition-colors ${
                    role.id === selectedRoleId
                      ? 'border-teal-600 bg-teal-50/70'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-navy-900">{role.name}</span>
                    <Badge variant="neutral">{role.userCount} users</Badge>
                  </div>
                  {role.description && (
                    <p className="mt-1 text-xs text-slate-500">{role.description}</p>
                  )}
                </button>
              ))}
            </CardContent>
          </Card>

          <Card className="lg:col-span-2">
            <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <CardTitle>
                  {activeRole ? `Permissions: ${activeRole.name}` : 'Permissions'}
                </CardTitle>
                <CardDescription>
                  Toggle module access for the selected role. Backend routes enforce these keys.
                </CardDescription>
              </div>
              <Button onClick={handleSave} disabled={isDemoMode || saving || !activeRole} size="sm">
                <Save className="h-4 w-4" />
                <span>{isDemoMode ? 'Read-Only' : saving ? 'Saving...' : 'Save Permissions'}</span>
              </Button>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {permissions.map((perm) => {
                  const checked = selectedKeys.has(perm.key);
                  return (
                    <label
                      key={perm.id}
                      className="flex items-start gap-3 rounded-lg border border-slate-200 p-3 cursor-pointer hover:bg-slate-50"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => togglePermission(perm.key)}
                        className="mt-1 h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-600"
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-navy-900">{perm.module}</p>
                        <p className="text-xs text-slate-500">{perm.key}</p>
                      </div>
                    </label>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}

