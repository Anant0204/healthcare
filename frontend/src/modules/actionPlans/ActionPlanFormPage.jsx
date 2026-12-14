import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { AlertCircle, ArrowLeft, Save } from 'lucide-react';
import {
  createActionPlan,
  fetchActionPlanById,
  updateActionPlan,
} from '@/services/actionPlanService';
import { fetchAuditById, fetchAudits } from '@/services/auditService';
import { fetchComplianceRecords } from '@/services/complianceService';
import { fetchRiskAssessmentById, fetchRiskAssessments } from '@/services/riskAssessmentService';
import { fetchServiceUsers } from '@/services/serviceUserService';
import { fetchLinkableUsers, fetchStaffList } from '@/services/staffService';
import { extractFieldErrors } from '@/utils/formErrors';
import { useAuth } from '@/hooks/useAuth';
import { PageHeader } from '@/components/common/PageHeader';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { FormField } from '@/components/forms/FormField';

const ACTION_REF_REGEX = /^[A-Z0-9-]{3,32}$/;

export function ActionPlanFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user, hasPermission, isDemoMode } = useAuth();

  const preSource = searchParams.get('sourceModule') || 'GENERAL';
  const preAuditId = searchParams.get('auditId') || '';
  const preFindingId = searchParams.get('findingId') || '';

  const [form, setForm] = useState({
    actionRef: '',
    title: '',
    description: '',
    sourceModule: ['AUDIT', 'COMPLIANCE', 'RISK', 'GENERAL'].includes(preSource)
      ? preSource
      : 'GENERAL',
    priority: 'MEDIUM',
    status: 'OPEN',
    dueDate: '',
    ownerId: user?.id || '',
    auditId: preAuditId,
    auditFindingId: preFindingId,
    complianceRecordId: '',
    riskAssessmentId: '',
    riskControlActionId: '',
    serviceUserId: '',
  });

  const [owners, setOwners] = useState([]);
  const [serviceUsers, setServiceUsers] = useState([]);
  const [audits, setAudits] = useState([]);
  const [auditFindings, setAuditFindings] = useState([]);
  const [complianceRecords, setComplianceRecords] = useState([]);
  const [riskAssessments, setRiskAssessments] = useState([]);
  const [riskActions, setRiskActions] = useState([]);
  const [expectedUpdatedAt, setExpectedUpdatedAt] = useState(null);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const canViewStaff = hasPermission('staff_records:view') || hasPermission('hr:view');
        const canManageStaff = hasPermission('staff_records:manage');
        const canViewClients = hasPermission('service_users:view');
        const canViewAudits = hasPermission('audits:view');
        const canViewCompliance = hasPermission('compliance:view');
        const canViewRisk = hasPermission('risk_assessments:view');

        const [existing, staffRes, linkable, suRes, audRes, cmpRes, raRes] = await Promise.all([
          isEdit ? fetchActionPlanById(id) : Promise.resolve(null),
          canViewStaff ? fetchStaffList({ page: 1, limit: 50 }) : Promise.resolve(null),
          canManageStaff ? fetchLinkableUsers() : Promise.resolve([]),
          canViewClients ? fetchServiceUsers({ page: 1, limit: 50 }) : Promise.resolve(null),
          !isEdit && canViewAudits ? fetchAudits({ page: 1, limit: 50 }) : Promise.resolve(null),
          !isEdit && canViewCompliance
            ? fetchComplianceRecords({ page: 1, limit: 50 })
            : Promise.resolve(null),
          !isEdit && canViewRisk ? fetchRiskAssessments({ page: 1, limit: 50 }) : Promise.resolve(null),
        ]);

        if (!active) return;

        const map = new Map();
        if (user?.id) {
          map.set(user.id, { id: user.id, firstName: user.firstName, lastName: user.lastName });
        }
        for (const s of staffRes?.items || []) {
          if (s.user?.id && s.user.isActive !== false) map.set(s.user.id, s.user);
        }
        for (const u of linkable || []) map.set(u.id, u);
        if (existing?.owner?.id) map.set(existing.owner.id, existing.owner);

        setOwners(Array.from(map.values()));
        setServiceUsers(suRes?.items || []);
        setAudits(audRes?.items || []);
        setComplianceRecords(cmpRes?.items || []);
        setRiskAssessments(raRes?.items || []);

        if (existing) {
          setExpectedUpdatedAt(existing.updatedAt || null);
          setForm({
            actionRef: existing.actionRef || '',
            title: existing.title || '',
            description: existing.description || '',
            sourceModule: existing.sourceModule || 'GENERAL',
            priority: existing.priority || 'MEDIUM',
            status: existing.status || 'OPEN',
            dueDate: existing.dueDate ? String(existing.dueDate).slice(0, 10) : '',
            ownerId: existing.ownerId || user?.id || '',
            auditId: existing.auditFinding?.audit?.id || '',
            auditFindingId: existing.auditFindingId || '',
            complianceRecordId: existing.complianceRecordId || '',
            riskAssessmentId: existing.riskControlAction?.riskAssessment?.id || '',
            riskControlActionId: existing.riskControlActionId || '',
            serviceUserId: existing.serviceUserId || '',
          });
        } else if (preAuditId && canViewAudits) {
          const auditDetail = await fetchAuditById(preAuditId);
          if (active) {
            setAuditFindings(auditDetail.findings || []);
            if (auditDetail.serviceUserId) {
              setForm((prev) => ({ ...prev, serviceUserId: auditDetail.serviceUserId }));
            }
          }
        }
      } catch (err) {
        if (active) setError(err.message || 'Unable to load action plan form.');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [id, isEdit]);

  const handleAuditSelect = async (auditId) => {
    setForm((p) => ({ ...p, auditId, auditFindingId: '' }));
    if (!auditId) {
      setAuditFindings([]);
      return;
    }
    try {
      const detail = await fetchAuditById(auditId);
      setAuditFindings(detail.findings || []);
      if (detail.serviceUserId) {
        setForm((p) => ({ ...p, serviceUserId: detail.serviceUserId }));
      }
    } catch (err) {
      setError(err.message || 'Unable to load audit findings.');
    }
  };

  const handleRiskSelect = async (raId) => {
    setForm((p) => ({ ...p, riskAssessmentId: raId, riskControlActionId: '' }));
    if (!raId) {
      setRiskActions([]);
      return;
    }
    try {
      const detail = await fetchRiskAssessmentById(raId);
      setRiskActions(detail.controlActions || detail.actions || []);
      if (detail.serviceUserId) {
        setForm((p) => ({ ...p, serviceUserId: detail.serviceUserId }));
      }
    } catch (err) {
      setError(err.message || 'Unable to load risk control actions.');
    }
  };

  const handleComplianceSelect = (compId) => {
    const selected = complianceRecords.find((c) => c.id === compId);
    setForm((p) => ({
      ...p,
      complianceRecordId: compId,
      serviceUserId:
        selected?.scope === 'SERVICE_USER' ? selected.serviceUserId || '' : '',
    }));
  };

  const validateClient = () => {
    const errs = {};
    if (!isEdit && !ACTION_REF_REGEX.test(form.actionRef.trim().toUpperCase())) {
      errs.actionRef = 'Action ref must be 3–32 characters (letters, numbers, hyphens).';
    }
    if (!form.title.trim() || form.title.trim().length < 3) {
      errs.title = 'Title must be at least 3 characters.';
    }
    if (!form.description.trim() || form.description.trim().length < 5) {
      errs.description = 'Description must be at least 5 characters.';
    }
    if (!form.dueDate) errs.dueDate = 'Due date is required.';
    if (!form.ownerId) errs.ownerId = 'Owner is required.';

    if (!isEdit) {
      if (form.sourceModule === 'AUDIT' && !form.auditFindingId) {
        errs.auditFindingId = 'Select an audit finding for AUDIT source.';
      }
      if (form.sourceModule === 'COMPLIANCE' && !form.complianceRecordId) {
        errs.complianceRecordId = 'Select a compliance record for COMPLIANCE source.';
      }
      if (form.sourceModule === 'RISK' && !form.riskControlActionId) {
        errs.riskControlActionId = 'Select a risk control action for RISK source.';
      }
    }

    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting || isDemoMode) return;
    setError('');
    if (!validateClient()) return;

    setSubmitting(true);
    try {
      let saved;
      if (isEdit) {
        saved = await updateActionPlan(id, {
          title: form.title.trim(),
          description: form.description.trim(),
          priority: form.priority,
          status: form.status,
          dueDate: form.dueDate,
          ownerId: form.ownerId,
          ...(expectedUpdatedAt ? { expectedUpdatedAt } : {}),
        });
      } else {
        saved = await createActionPlan({
          actionRef: form.actionRef.trim().toUpperCase(),
          title: form.title.trim(),
          description: form.description.trim(),
          sourceModule: form.sourceModule,
          priority: form.priority,
          status: form.status,
          dueDate: form.dueDate,
          ownerId: form.ownerId,
          auditFindingId: form.sourceModule === 'AUDIT' ? form.auditFindingId : null,
          complianceRecordId:
            form.sourceModule === 'COMPLIANCE' ? form.complianceRecordId : null,
          riskControlActionId:
            form.sourceModule === 'RISK' ? form.riskControlActionId : null,
          serviceUserId: form.serviceUserId || null,
        });
      }

      navigate(`/action-plans/${saved.id}`, {
        state: { successMessage: isEdit ? 'Action plan updated.' : 'Action plan created.' },
      });
    } catch (err) {
      const mapped = extractFieldErrors(err);
      if (Object.keys(mapped).length > 0) setFieldErrors(mapped);
      setError(err.message || 'Unable to save action plan.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={isEdit ? `Edit Action Plan (${form.actionRef})` : 'Create Action Plan'}
        description={
          isEdit
            ? 'Update priority, due date, owner, and progress. Source links remain immutable.'
            : 'Create a corrective action plan linked to an Audit Finding, Compliance Record, Risk Action, or General.'
        }
        actions={
          <Button variant="outline" size="sm" asChild>
            <Link to={isEdit ? `/action-plans/${id}` : '/action-plans'}>
              <ArrowLeft className="h-4 w-4" />
              <span>Back</span>
            </Link>
          </Button>
        }
      />

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Action Plan Details</CardTitle>
          <CardDescription>Fields marked with * are required.</CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="h-10 animate-pulse rounded bg-slate-100" />
              ))}
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <FormField id="actionRef" label="Action Reference" required error={fieldErrors.actionRef}>
                  <Input
                    id="actionRef"
                    value={form.actionRef}
                    onChange={(e) => setForm((p) => ({ ...p, actionRef: e.target.value }))}
                    disabled={isEdit || submitting}
                    placeholder="ACT-001"
                  />
                </FormField>

                <FormField id="title" label="Title" required error={fieldErrors.title}>
                  <Input
                    id="title"
                    value={form.title}
                    onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                    disabled={submitting}
                  />
                </FormField>

                <FormField id="sourceModule" label="Source Module" required>
                  <Select
                    id="sourceModule"
                    value={form.sourceModule}
                    disabled={isEdit || submitting}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        sourceModule: e.target.value,
                        auditId: '',
                        auditFindingId: '',
                        complianceRecordId: '',
                        riskAssessmentId: '',
                        riskControlActionId: '',
                        serviceUserId: '',
                      }))
                    }
                  >
                    <option value="GENERAL">GENERAL</option>
                    <option value="AUDIT">AUDIT</option>
                    <option value="COMPLIANCE">COMPLIANCE</option>
                    <option value="RISK">RISK</option>
                  </Select>
                </FormField>

                <FormField id="ownerId" label="Action Owner" required error={fieldErrors.ownerId}>
                  <Select
                    id="ownerId"
                    value={form.ownerId}
                    onChange={(e) => setForm((p) => ({ ...p, ownerId: e.target.value }))}
                    disabled={submitting}
                  >
                    <option value="">Select owner...</option>
                    {owners.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.firstName} {o.lastName}
                      </option>
                    ))}
                  </Select>
                </FormField>

                {!isEdit && form.sourceModule === 'AUDIT' && (
                  <>
                    <FormField id="auditId" label="Audit Record" required>
                      <Select
                        id="auditId"
                        value={form.auditId}
                        onChange={(e) => handleAuditSelect(e.target.value)}
                      >
                        <option value="">Select audit...</option>
                        {audits.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.auditRef} — {a.title}
                          </option>
                        ))}
                      </Select>
                    </FormField>
                    <FormField
                      id="auditFindingId"
                      label="Audit Finding"
                      required
                      error={fieldErrors.auditFindingId}
                    >
                      <Select
                        id="auditFindingId"
                        value={form.auditFindingId}
                        onChange={(e) =>
                          setForm((p) => ({ ...p, auditFindingId: e.target.value }))
                        }
                      >
                        <option value="">Select finding...</option>
                        {auditFindings.map((f) => (
                          <option key={f.id} value={f.id}>
                            #{f.findingNumber} ({f.severity}) — {f.description.slice(0, 60)}
                          </option>
                        ))}
                      </Select>
                    </FormField>
                  </>
                )}

                {!isEdit && form.sourceModule === 'COMPLIANCE' && (
                  <FormField
                    id="complianceRecordId"
                    label="Compliance Record"
                    required
                    error={fieldErrors.complianceRecordId}
                    className="md:col-span-2"
                  >
                    <Select
                      id="complianceRecordId"
                      value={form.complianceRecordId}
                      onChange={(e) => handleComplianceSelect(e.target.value)}
                    >
                      <option value="">Select compliance record...</option>
                      {complianceRecords.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.complianceRef} ({c.scope}) — {c.title}
                        </option>
                      ))}
                    </Select>
                  </FormField>
                )}

                {!isEdit && form.sourceModule === 'RISK' && (
                  <>
                    <FormField id="riskAssessmentId" label="Risk Assessment" required>
                      <Select
                        id="riskAssessmentId"
                        value={form.riskAssessmentId}
                        onChange={(e) => handleRiskSelect(e.target.value)}
                      >
                        <option value="">Select risk assessment...</option>
                        {riskAssessments.map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.assessmentRef} — {r.title}
                          </option>
                        ))}
                      </Select>
                    </FormField>
                    <FormField
                      id="riskControlActionId"
                      label="Risk Control Action"
                      required
                      error={fieldErrors.riskControlActionId}
                    >
                      <Select
                        id="riskControlActionId"
                        value={form.riskControlActionId}
                        onChange={(e) =>
                          setForm((p) => ({ ...p, riskControlActionId: e.target.value }))
                        }
                      >
                        <option value="">Select control action...</option>
                        {riskActions.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.description.slice(0, 70)} ({a.status})
                          </option>
                        ))}
                      </Select>
                    </FormField>
                  </>
                )}

                <FormField id="priority" label="Priority" required error={fieldErrors.priority}>
                  <Select
                    id="priority"
                    value={form.priority}
                    onChange={(e) => setForm((p) => ({ ...p, priority: e.target.value }))}
                    disabled={submitting}
                  >
                    <option value="LOW">LOW</option>
                    <option value="MEDIUM">MEDIUM</option>
                    <option value="HIGH">HIGH</option>
                  </Select>
                </FormField>

                <FormField id="status" label="Status" required error={fieldErrors.status}>
                  <Select
                    id="status"
                    value={form.status}
                    onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}
                    disabled={submitting}
                  >
                    <option value="OPEN">OPEN</option>
                    <option value="IN_PROGRESS">IN_PROGRESS</option>
                    <option value="COMPLETED">COMPLETED</option>
                    <option value="CANCELLED">CANCELLED</option>
                  </Select>
                </FormField>

                <FormField id="dueDate" label="Due Date" required error={fieldErrors.dueDate}>
                  <Input
                    id="dueDate"
                    type="date"
                    value={form.dueDate}
                    onChange={(e) => setForm((p) => ({ ...p, dueDate: e.target.value }))}
                    disabled={submitting}
                  />
                </FormField>

                {!isEdit && form.sourceModule === 'GENERAL' && (
                  <FormField id="serviceUserId" label="Service User (Optional)">
                    <Select
                      id="serviceUserId"
                      value={form.serviceUserId}
                      onChange={(e) => setForm((p) => ({ ...p, serviceUserId: e.target.value }))}
                    >
                      <option value="">None (Organization-wide)</option>
                      {serviceUsers.map((su) => (
                        <option key={su.id} value={su.id}>
                          {su.firstName} {su.lastName} ({su.referenceCode})
                        </option>
                      ))}
                    </Select>
                  </FormField>
                )}
              </div>

              <FormField
                id="description"
                label="Action Description"
                required
                error={fieldErrors.description}
              >
                <Textarea
                  id="description"
                  rows={4}
                  value={form.description}
                  onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                  disabled={submitting}
                />
              </FormField>

              <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-100 pt-4">
                <Button variant="outline" type="button" asChild>
                  <Link to={isEdit ? `/action-plans/${id}` : '/action-plans'}>Cancel</Link>
                </Button>
                <Button type="submit" disabled={submitting || isDemoMode}>
                  <Save className="h-4 w-4" />
                  <span>{submitting ? 'Saving...' : isEdit ? 'Save Changes' : 'Create Action Plan'}</span>
                </Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

