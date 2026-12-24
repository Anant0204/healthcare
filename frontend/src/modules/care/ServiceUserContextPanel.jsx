import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { UserCheck, HeartHandshake, ShieldAlert, NotebookPen, ChevronDown, ChevronUp } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { getRiskLevelVariant, riskLevelLabel } from '@/utils/riskMatrix';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { FormField } from '@/components/forms/FormField';

/**
 * Shared Service User selector + collapsible Care Plan / Risk / Daily Note context panel.
 * Collapsed by default on mobile (< 768px) so the entry form stays first.
 */
export function ServiceUserContextPanel({
  serviceUsers,
  selectedId,
  onSelect,
  context,
  loadingContext,
  allowAllOption = false,
  hideSelector = false,
}) {
  const [expanded, setExpanded] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  );

  return (
    <Card className="border-slate-200">
      <CardHeader className="pb-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <UserCheck className="h-4 w-4 text-teal-600" />
              <span>Service User Context</span>
            </CardTitle>
            <CardDescription>
              Existing Care Plans, Risk Assessments, and recent Daily Notes for the selected service user.
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {!hideSelector && (
              <div className="w-full sm:w-64">
                <FormField id="care-su-select" label="Service User">
                  <Select
                    id="care-su-select"
                    value={selectedId}
                    onChange={(e) => onSelect(e.target.value)}
                  >
                    {allowAllOption && <option value="">All Authorised Service Users</option>}
                    {!allowAllOption && !selectedId && <option value="">Select service user...</option>}
                    {serviceUsers.map((su) => (
                      <option key={su.id} value={su.id}>
                        {su.firstName} {su.lastName} ({su.referenceCode})
                      </option>
                    ))}
                  </Select>
                </FormField>
              </div>
            )}
            {selectedId && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setExpanded((v) => !v)}
                className="min-h-[44px] gap-1.5"
              >
                {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                <span>{expanded ? 'Hide Context' : 'Show Context'}</span>
              </Button>
            )}
          </div>
        </div>
      </CardHeader>

      {selectedId && expanded && (
        <CardContent className="pt-0">
          {loadingContext ? (
            <p className="text-xs text-slate-500">Loading existing care context...</p>
          ) : context ? (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-xs font-semibold text-navy-900">
                    <HeartHandshake className="h-3.5 w-3.5 text-blue-600" />
                    Active Care Plans ({context.carePlans?.length || 0})
                  </span>
                  <Link to="/care-plans" className="text-[11px] font-medium text-teal-700 hover:underline">
                    Open
                  </Link>
                </div>
                {context.carePlans?.length ? (
                  context.carePlans.slice(0, 2).map((cp) => (
                    <div key={cp.id} className="text-xs text-slate-600 border-t border-slate-200/70 pt-1">
                      <p className="font-medium text-navy-900 truncate">{cp.title}</p>
                      <p className="line-clamp-2 text-[11px] text-slate-500">{cp.supportNeeds || cp.summary}</p>
                    </div>
                  ))
                ) : (
                  <p className="text-[11px] text-slate-500">No active care plans recorded.</p>
                )}
              </div>

              <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-xs font-semibold text-navy-900">
                    <ShieldAlert className="h-3.5 w-3.5 text-orange-500" />
                    Risk Assessments ({context.riskAssessments?.length || 0})
                  </span>
                  <Link to="/risk-assessments" className="text-[11px] font-medium text-teal-700 hover:underline">
                    Open
                  </Link>
                </div>
                {context.riskAssessments?.length ? (
                  context.riskAssessments.slice(0, 2).map((ra) => (
                    <div key={ra.id} className="text-xs text-slate-600 border-t border-slate-200/70 pt-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-medium text-navy-900 truncate">{ra.title}</span>
                        <Badge variant={getRiskLevelVariant(ra.riskLevel)}>
                          {riskLevelLabel(ra.riskLevel)}
                        </Badge>
                      </div>
                      <p className="line-clamp-1 text-[11px] text-slate-500">{ra.mitigationPlan || ra.summary}</p>
                    </div>
                  ))
                ) : (
                  <p className="text-[11px] text-slate-500">No active risk assessments recorded.</p>
                )}
              </div>

              <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-xs font-semibold text-navy-900">
                    <NotebookPen className="h-3.5 w-3.5 text-violet-600" />
                    Recent Daily Notes ({context.recentNotes?.length || 0})
                  </span>
                  <Link to="/daily-care-notes" className="text-[11px] font-medium text-teal-700 hover:underline">
                    Open
                  </Link>
                </div>
                {context.recentNotes?.length ? (
                  context.recentNotes.slice(0, 2).map((n) => (
                    <div key={n.id} className="text-xs text-slate-600 border-t border-slate-200/70 pt-1">
                      <p className="font-medium text-navy-900">{n.category} · {n.shiftType}</p>
                      <p className="line-clamp-2 text-[11px] text-slate-500">{n.noteText}</p>
                    </div>
                  ))
                ) : (
                  <p className="text-[11px] text-slate-500">No recent daily care notes.</p>
                )}
              </div>
            </div>
          ) : null}
        </CardContent>
      )}
    </Card>
  );
}
