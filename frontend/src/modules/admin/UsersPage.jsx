import React, { useEffect, useState } from 'react';
import { UserPlus, AlertCircle, CheckCircle2 } from 'lucide-react';
import { createUser, fetchRoles, fetchUsers, updateUser } from '@/services/adminService';
import { useAuth } from '@/hooks/useAuth';
import { PageHeader } from '@/components/common/PageHeader';
import { Drawer } from '@/components/common/Drawer';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { PasswordInput } from '@/components/ui/password-input';
import { Select } from '@/components/ui/select';
import { FormField } from '@/components/forms/FormField';
import { ResponsiveTable } from '@/components/tables/ResponsiveTable';
import { PASSWORD_HINT } from '@/utils/password';
import { ResetPasswordDialog } from './ResetPasswordDialog';

function formatApiError(err, fallback) {
  if (Array.isArray(err?.details) && err.details.length > 0) {
    return err.details.map((d) => d.message).filter(Boolean).join(' ');
  }
  return err?.message || fallback;
}

export function UsersPage() {
  const { user: currentUser, isDemoMode } = useAuth();
  const [users, setUsers] = useState([]);
  const [roles, setRoles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    password: '',
    roleId: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [resetTarget, setResetTarget] = useState(null);

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const [usersData, rolesData] = await Promise.all([fetchUsers(), fetchRoles()]);
      setUsers(usersData);
      // Old unused "DEMO" role left in the database; users only get the 4 real roles.
      const assignableRoles = rolesData.filter((role) => role.name !== 'DEMO');
      setRoles(assignableRoles);
      if (assignableRoles.length > 0 && !form.roleId) {
        setForm((prev) => ({ ...prev, roleId: assignableRoles[0].id }));
      }
    } catch (err) {
      setError(err.message || 'Failed to load users.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreateUser = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSubmitting(true);
    try {
      await createUser(form);
      setSuccess('User account created.');
      setFormOpen(false);
      setForm((prev) => ({
        ...prev,
        firstName: '',
        lastName: '',
        email: '',
        password: '',
      }));
      await loadData();
    } catch (err) {
      setError(formatApiError(err, 'Could not create user.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleActive = async (target) => {
    setError('');
    setSuccess('');
    try {
      await updateUser(target.id, { isActive: !target.isActive });
      setSuccess(`Updated status for ${target.email}.`);
      await loadData();
    } catch (err) {
      setError(formatApiError(err, 'Could not update user status.'));
    }
  };

  const columns = [
    {
      key: 'name',
      header: 'Name',
      render: (row) => `${row.firstName} ${row.lastName}`,
    },
    { key: 'email', header: 'Email' },
    {
      key: 'role',
      header: 'Role',
      render: (row) => <Badge variant="teal">{row.role?.name || 'Unassigned'}</Badge>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => (
        <Badge variant={row.isActive ? 'teal' : 'neutral'}>
          {row.isActive ? 'Active' : 'Inactive'}
        </Badge>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (row) => (
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={isDemoMode || row.id === currentUser?.id}
            onClick={() => handleToggleActive(row)}
          >
            {row.isActive ? 'Deactivate' : 'Activate'}
          </Button>
          {row.id !== currentUser?.id && (
            <Button
              variant="ghost"
              size="sm"
              disabled={isDemoMode}
              onClick={() => setResetTarget(row)}
            >
              Reset Password
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="User Management"
        description="Create and manage staff user accounts and role assignments."
        badge={<Badge variant="teal">Admin Area</Badge>}
        actions={
          !isDemoMode && (
            <Button size="sm" onClick={() => { setError(''); setFormOpen(true); }}>
              <UserPlus className="h-4 w-4" />
              <span>Create User</span>
            </Button>
          )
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

      <Drawer
        open={formOpen}
        onClose={() => setFormOpen(false)}
        busy={submitting}
        title="Create User Account"
        description="Passwords require 6+ characters with uppercase, lowercase, and a number."
      >
        {error && (
          <div role="alert" className="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}
          <form onSubmit={handleCreateUser} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField id="user-first" label="First Name" required>
                <Input
                  id="user-first"
                  value={form.firstName}
                  onChange={(e) => setForm({ ...form, firstName: e.target.value })}
                  required
                />
              </FormField>
              <FormField id="user-last" label="Last Name" required>
                <Input
                  id="user-last"
                  value={form.lastName}
                  onChange={(e) => setForm({ ...form, lastName: e.target.value })}
                  required
                />
              </FormField>
              <FormField id="user-email" label="Email" required>
                <Input
                  id="user-email"
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  required
                />
              </FormField>
              <FormField id="user-password" label="Temporary Password" hint={PASSWORD_HINT} required>
                <PasswordInput
                  id="user-password"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  required
                />
              </FormField>
              <FormField id="user-role" label="Assigned Role" required>
                <Select
                  id="user-role"
                  value={form.roleId}
                  onChange={(e) => setForm({ ...form, roleId: e.target.value })}
                  required
                >
                  {roles.map((role) => (
                    <option key={role.id} value={role.id}>
                      {role.name}
                    </option>
                  ))}
                </Select>
              </FormField>
            </div>
            <Button type="submit" disabled={isDemoMode || submitting}>
              <UserPlus className="h-4 w-4" />
              <span>{isDemoMode ? 'Read-Only in Demo Mode' : submitting ? 'Creating...' : 'Create User'}</span>
            </Button>
          </form>
      </Drawer>

      <Card>
        <CardHeader>
          <CardTitle>System Users</CardTitle>
          <CardDescription>All registered user accounts stored in PostgreSQL.</CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-slate-500">Loading users...</p>
          ) : (
            <ResponsiveTable columns={columns} data={users} emptyMessage="No users found." />
          )}
        </CardContent>
      </Card>

      {resetTarget && (
        <ResetPasswordDialog
          user={resetTarget}
          onClose={() => setResetTarget(null)}
          onDone={() => {
            setError('');
            setSuccess(`Password reset for ${resetTarget.email}. Share the new password with them securely.`);
            setResetTarget(null);
          }}
        />
      )}
    </div>
  );
}

