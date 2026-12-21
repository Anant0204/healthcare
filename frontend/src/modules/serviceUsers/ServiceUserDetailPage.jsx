import React, { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { ArrowLeft, Pencil, Archive, RotateCcw, AlertCircle, CheckCircle2 } from 'lucide-react';
import { fetchServiceUserById, updateServiceUserStatus } from '@/services/serviceUserService';
import { useAuth } from '@/hooks/useAuth';
import { PageHeader } from '@/components/common/PageHeader';
import { AttachmentsPanel } from '@/components/attachments/AttachmentsPanel';
import { ProfilePhoto } from '@/components/attachments/ProfilePhoto';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ServiceUserAssignmentsCard } from './ServiceUserAssignmentsCard';
import { ServiceUserFamilySection } from './ServiceUserFamilySection';

function getStatusVariant(status) {
  if (status === 'ACTIVE') return 'teal';
  if (status === 'INACTIVE') return 'warning';
  return 'neutral';
}

function DetailRow({ label, value }) {
  return (
    <div className="space-y-0.5">
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p className="text-sm text-navy-900 break-words">{value || '--'}</p>
    </div>
  );
}

export function ServiceUserDetailPage() {
  const { id } = useParams();
  const location = useLocation();
  const { hasPermission, isDemoMode } = useAuth();

  const canEdit = hasPermission('service_users:edit');
  const canArchive = hasPermission('service_users:archive');
  const canManageAssignments = hasPermission('assignments:manage');

  const [serviceUser, setServiceUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [error, setError] = useState(location.state?.warningMessage || '');
  const [success, setSuccess] = useState(location.state?.flash || '');

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const data = await fetchServiceUserById(id);
        if (active) setServiceUser(data);
      } catch (err) {
        if (active) setError(err.message || 'Unable to load service user.');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [id]);

  const handleStatusChange = async (nextStatus) => {
    setError('');
    setSuccess('');
    setUpdatingStatus(true);
    try {
      const updated = await updateServiceUserStatus(id, nextStatus);
      setServiceUser(updated);
      setSuccess(`Service user status updated to ${updated.status}.`);
    } catch (err) {
      setError(err.message || 'Unable to update status.');
    } finally {
      setUpdatingStatus(false);
    }
  };

  if (loading) {
    return <p className="text-sm text-slate-500">Loading service user profile...</p>;
  }

  if (!serviceUser) {
    return (
      <div className="space-y-4">
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error || 'Service user not found.'}
        </div>
        <Link to="/service-users">
          <Button variant="outline" size="sm">
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Service Users</span>
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {serviceUser && (
        <ProfilePhoto
          entityType="SERVICE_USER"
          entityId={serviceUser.id}
          name={`${serviceUser.firstName} ${serviceUser.lastName}`}
          canEdit={canEdit && !isDemoMode}
        />
      )}
      <PageHeader
        title={`${serviceUser.firstName} ${serviceUser.lastName}`}
        description={`Reference: ${serviceUser.referenceCode}`}
        badge={<Badge variant={getStatusVariant(serviceUser.status)}>{serviceUser.status}</Badge>}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link to="/service-users">
              <Button variant="outline" size="sm">
                <ArrowLeft className="h-4 w-4" />
                <span>Back</span>
              </Button>
            </Link>
            {canEdit && (
              <Link
                to={isDemoMode ? '#' : `/service-users/${serviceUser.id}/edit`}
                onClick={(e) => isDemoMode && e.preventDefault()}
              >
                <Button variant="default" size="sm" disabled={isDemoMode}>
                  <Pencil className="h-4 w-4" />
                  <span>Edit</span>
                </Button>
              </Link>
            )}
            {canArchive && (
              serviceUser.status === 'ARCHIVED' ? (
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={isDemoMode || updatingStatus}
                  onClick={() => handleStatusChange('ACTIVE')}
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>Restore Active</span>
                </Button>
              ) : (
                <Button
                  variant="outline"
                  size="sm"
                  disabled={isDemoMode || updatingStatus}
                  onClick={() => handleStatusChange('ARCHIVED')}
                >
                  <Archive className="h-4 w-4" />
                  <span>Archive</span>
                </Button>
              )
            )}
          </div>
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

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Personal Details</CardTitle>
            <CardDescription>Core identity information.</CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <DetailRow label="Reference Code" value={serviceUser.referenceCode} />
            <DetailRow label="Preferred Name" value={serviceUser.preferredName} />
            <DetailRow
              label="Date of Birth"
              value={serviceUser.dateOfBirth ? String(serviceUser.dateOfBirth).slice(0, 10) : '--'}
            />
            <DetailRow label="Gender" value={serviceUser.gender} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Contact &amp; Address</CardTitle>
            <CardDescription>Residential address and contact channels.</CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <DetailRow label="Phone" value={serviceUser.phone} />
            <DetailRow label="Email" value={serviceUser.email} />
            <DetailRow
              label="Address"
              value={[
                serviceUser.addressLine1,
                serviceUser.addressLine2,
                serviceUser.city,
                serviceUser.county,
                serviceUser.postcode,
              ]
                .filter(Boolean)
                .join(', ')}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Emergency Contact</CardTitle>
            <CardDescription>Primary emergency contact details.</CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <DetailRow label="Name" value={serviceUser.emergencyContactName} />
            <DetailRow label="Phone" value={serviceUser.emergencyContactPhone} />
            <DetailRow label="Relationship" value={serviceUser.emergencyContactRel} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Record Accountability</CardTitle>
            <CardDescription>Creation and last-modified metadata.</CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <DetailRow
              label="Created By"
              value={
                serviceUser.createdBy
                  ? `${serviceUser.createdBy.firstName} ${serviceUser.createdBy.lastName}`
                  : '--'
              }
            />
            <DetailRow
              label="Created At"
              value={serviceUser.createdAt ? new Date(serviceUser.createdAt).toLocaleString() : '--'}
            />
            <DetailRow
              label="Last Updated By"
              value={
                serviceUser.updatedBy
                  ? `${serviceUser.updatedBy.firstName} ${serviceUser.updatedBy.lastName}`
                  : '--'
              }
            />
            <DetailRow
              label="Archived At"
              value={serviceUser.archivedAt ? new Date(serviceUser.archivedAt).toLocaleString() : '--'}
            />
          </CardContent>
        </Card>
      </div>

      {canManageAssignments && (
        <ServiceUserAssignmentsCard
          serviceUserId={serviceUser.id}
          serviceUserStatus={serviceUser.status}
        />
      )}

      <ServiceUserFamilySection serviceUserId={serviceUser.id} />

      <AttachmentsPanel
        entityType="SERVICE_USER"
        entityId={serviceUser.id}
        title="Documents"
        accept="documents"
        canEdit={canEdit && !isDemoMode}
      />

      <AttachmentsPanel
        entityType="SERVICE_USER"
        entityId={serviceUser.id}
        title="Photos"
        accept="images"
        defaultCategory="PHOTO"
        categories={[
          { value: 'PHOTO', label: 'Photo' },
          { value: 'GENERAL', label: 'General' },
        ]}
        canEdit={canEdit && !isDemoMode}
      />
    </div>
  );
}

