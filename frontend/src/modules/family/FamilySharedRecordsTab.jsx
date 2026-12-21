import React from 'react';
import { ExternalLink, Loader2 } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

export function FamilySharedRecordsTab({
  title,
  currentLink,
  tabLoading,
  tabData,
  formatDate,
  formatDateTime,
  onOpenDocument,
}) {
  return (
    <Card className="border-slate-200 bg-white shadow-xs">
      <CardHeader>
        <CardTitle className="text-navy-900">{title}</CardTitle>
        <CardDescription>
          Information shared by the care team for{' '}
          {currentLink ? `${currentLink.serviceUser.firstName} ${currentLink.serviceUser.lastName}` : 'your relative'}.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {tabLoading ? (
          <div className="flex items-center gap-2 py-6 text-sm text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin text-teal-600" />
            Loading {title?.toLowerCase()}...
          </div>
        ) : tabData.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-sm text-slate-600">
            No {title?.toLowerCase() || 'items'} yet — the care team will share updates about{' '}
            {currentLink ? currentLink.serviceUser.firstName : 'your relative'} here.
          </div>
        ) : (
          tabData.map((item) => (
            <div
              key={item.id}
              className="rounded-xl border border-slate-200 bg-white p-4 space-y-1.5 shadow-2xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold text-navy-900">{item.title || item.originalFilename}</p>
                <div className="flex items-center gap-2">
                  <Badge variant="teal">
                    {item.category || item.appointmentType || item.status || 'Shared'}
                  </Badge>
                  {onOpenDocument && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => onOpenDocument(item)}
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      <span>Open</span>
                    </Button>
                  )}
                </div>
              </div>
              <p className="text-sm text-slate-700 whitespace-pre-line">
                {item.summaryText ||
                  item.approvedSummary ||
                  item.description ||
                  item.familyVisibleNote ||
                  item.originalFilename}
              </p>
              {item.goalsSummary && (
                <p className="text-xs text-slate-600 bg-slate-50 rounded-lg p-2">
                  <span className="font-medium">Goals:</span> {item.goalsSummary}
                </p>
              )}
              {(item.startsAt || item.occurredAt || item.publishedAt) && (
                <p className="text-xs text-slate-400 pt-1">
                  {item.startsAt
                    ? `Scheduled: ${formatDateTime(item.startsAt)}`
                    : item.occurredAt
                      ? `Date: ${formatDateTime(item.occurredAt)}`
                      : `Published: ${formatDate(item.publishedAt)}`}
                  {item.location ? ` • ${item.location}` : ''}
                </p>
              )}
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
}

