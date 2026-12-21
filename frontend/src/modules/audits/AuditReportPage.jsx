import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Printer } from 'lucide-react';
import { fetchAuditActionPlans, fetchAuditById } from '@/services/auditService';
import { PageHeader } from '@/components/common/PageHeader';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

function scoreBadgeVariant(score) {
  if (score === null || score === undefined) return 'neutral';
  if (Number(score) >= 90) return 'teal';
  if (Number(score) >= 75) return 'warning';
  return 'danger';
}

export function AuditReportPage() {
  const { id } = useParams();
  const [audit, setAudit] = useState(null);
  const [actions, setActions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([fetchAuditById(id), fetchAuditActionPlans(id).catch(() => [])])
      .then(([a, act]) => {
        if (!active) return;
        setAudit(a);
        setActions(act || []);
      })
      .catch((err) => {
        if (active) setError(err.message || 'Unable to load audit report.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  if (loading) return <p className="text-sm text-slate-500">Loading audit report...</p>;
  if (!audit) return <p className="text-sm text-red-700">{error || 'Audit not found.'}</p>;

  const overall = audit.scoreSummary?.overall;
  const sections = audit.scoreSummary?.sections || [];

  return (
    <div className="space-y-6 print:space-y-4">
      <div className="print:hidden">
        <PageHeader
          title={`Audit Report: ${audit.title}`}
          description={`${audit.auditRef} • ${audit.auditType}`}
          actions={
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" asChild>
                <Link to={`/audits/${id}`}>
                  <ArrowLeft className="h-4 w-4" />
                  <span>Back to Audit</span>
                </Link>
              </Button>
              <Button size="sm" onClick={() => window.print()}>
                <Printer className="h-4 w-4" />
                <span>Print / Save as PDF</span>
              </Button>
            </div>
          }
        />
      </div>

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle>{audit.title}</CardTitle>
              <p className="text-xs text-slate-500">
                {audit.auditRef} • {audit.auditType} • Status: {audit.status}
              </p>
            </div>
            <Badge variant={scoreBadgeVariant(overall?.scorePercent)}>
              Overall Score: {overall?.scorePercent !== null && overall?.scorePercent !== undefined ? `${overall.scorePercent}%` : 'N/A'}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-3">
          <div>
            <p className="text-xs text-slate-500">Client / Scope</p>
            <p className="font-medium text-navy-900">
              {audit.serviceUser
                ? `${audit.serviceUser.firstName} ${audit.serviceUser.lastName} (${audit.serviceUser.referenceCode})`
                : 'Organisation-Wide'}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Auditor</p>
            <p className="font-medium text-navy-900">
              {audit.auditor ? `${audit.auditor.firstName} ${audit.auditor.lastName}` : '--'}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Dates</p>
            <p className="font-medium text-navy-900">
              Audit: {audit.auditDate ? String(audit.auditDate).slice(0, 10) : '--'}
              {audit.nextDueDate ? ` • Next due: ${String(audit.nextDueDate).slice(0, 10)}` : ''}
            </p>
          </div>
        </CardContent>
      </Card>

      {sections.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Section Scores</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {sections.map((s) => (
              <div key={s.sectionTitle} className="flex items-center justify-between rounded border border-slate-200 px-3 py-2 text-sm">
                <span>{s.sectionTitle}</span>
                <Badge variant={scoreBadgeVariant(s.scorePercent)}>
                  {s.scorePercent !== null && s.scorePercent !== undefined ? `${s.scorePercent}%` : 'N/A'}
                </Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Questions &amp; Evidence ({audit.answers?.length || 0})</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {(audit.answers || []).map((ans, idx) => (
            <div key={ans.id} className="rounded border border-slate-200 p-3 text-sm space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-medium text-navy-900">
                  [{ans.sectionTitle}] {idx + 1}. {ans.questionText}
                </p>
                <Badge
                  variant={
                    ans.result === 'COMPLIANT'
                      ? 'teal'
                      : ans.result === 'NON_COMPLIANT'
                        ? 'danger'
                        : 'neutral'
                  }
                >
                  {ans.result || 'UNANSWERED'}
                </Badge>
              </div>
              {ans.evidence && <p className="text-xs text-slate-700">Evidence: {ans.evidence}</p>}
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Findings ({audit.findings?.length || 0}) &amp; Action Plans ({actions.length})</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          {(audit.findings || []).map((f) => (
            <div key={f.id} className="rounded border border-slate-200 p-3 space-y-1">
              <p className="font-semibold text-navy-900">
                Finding #{f.findingNumber} ({f.severity}) — {f.status}
              </p>
              <p className="text-slate-700">{f.description}</p>
            </div>
          ))}
          {actions.map((ap) => (
            <div key={ap.id} className="rounded border border-slate-200 bg-slate-50 p-3 space-y-1">
              <p className="font-semibold text-navy-900">
                Action {ap.actionRef}: {ap.title} ({ap.status})
              </p>
              <p className="text-xs text-slate-600">
                Due: {String(ap.dueDate).slice(0, 10)} • Owner:{' '}
                {ap.owner ? `${ap.owner.firstName} ${ap.owner.lastName}` : '--'}
              </p>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Manager Review &amp; Sign-Off</CardTitle>
        </CardHeader>
        <CardContent className="text-sm">
          {audit.signedOffAt ? (
            <div className="space-y-1">
              <p className="font-medium text-teal-800">
                Signed off by {audit.signedOffBy ? `${audit.signedOffBy.firstName} ${audit.signedOffBy.lastName}` : 'Manager'} on{' '}
                {String(audit.signedOffAt).slice(0, 10)}
              </p>
              <p className="text-slate-700">{audit.managerReviewNotes}</p>
            </div>
          ) : (
            <p className="text-slate-500">Pending manager sign-off.</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
