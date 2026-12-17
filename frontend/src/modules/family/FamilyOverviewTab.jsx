import React from 'react';
import {
  ArrowRight,
  CalendarClock,
  Clock,
  HeartHandshake,
  HelpCircle,
  MessageSquare,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

export function FamilyOverviewTab({
  links,
  currentLink,
  activeSummary,
  unreadCount,
  hasModulePerm,
  sectionCards,
  onSelectSection,
  getInitials,
  formatDate,
}) {
  return (
    <div className="space-y-6">
      {links.length === 0 ? (
        <Card className="border-slate-200 bg-white shadow-xs">
          <CardHeader>
            <CardTitle className="text-navy-900">No Active Authorised Relative</CardTitle>
            <CardDescription>
              Your family account is signed in, but no active consented relative link is currently enabled.
            </CardDescription>
          </CardHeader>
          <CardContent className="text-sm text-slate-600">
            Please contact the care team if you believe you should have access to updates for your relative.
          </CardContent>
        </Card>
      ) : (
        <Card className="overflow-hidden border-slate-200 bg-white shadow-xs">
          <div className="bg-gradient-to-r from-navy-900 to-teal-800 px-6 py-4 text-white">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-4">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-2 border-white/30 bg-white/15 text-lg font-bold text-white">
                  {getInitials(currentLink.serviceUser.firstName, currentLink.serviceUser.lastName)}
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-bold">
                      {currentLink.serviceUser.firstName} {currentLink.serviceUser.lastName}
                    </h2>
                    {currentLink.serviceUser.preferredName && (
                      <span className="text-xs text-teal-100">
                        ({currentLink.serviceUser.preferredName})
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-teal-100 mt-0.5">
                    Relationship: {currentLink.relationshipType.replace(/_/g, ' ')}
                    {currentLink.isPrimaryNextOfKin ? ' • Primary Next of Kin' : ''}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 px-3 py-1 text-xs font-medium text-emerald-100 border border-emerald-300/30">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Active &amp; Consented
                </span>
              </div>
            </div>
          </div>

          <CardContent className="p-5 sm:p-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Last Approved Care Update
                </p>
                {!hasModulePerm('CARE_UPDATES') ? (
                  <p className="text-sm text-slate-500">
                    Care Updates sharing is not currently enabled for this link.
                  </p>
                ) : activeSummary.latestCareUpdate ? (
                  <div>
                    <p className="font-semibold text-navy-900">
                      {activeSummary.latestCareUpdate.title}
                    </p>
                    <p className="text-sm text-slate-600 line-clamp-2 mt-0.5">
                      {activeSummary.latestCareUpdate.summaryText}
                    </p>
                    <p className="text-xs text-slate-400 mt-1 flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      Published {formatDate(activeSummary.latestCareUpdate.publishedAt)}
                    </p>
                  </div>
                ) : (
                  <p className="text-sm text-slate-500">No approved updates have been published yet.</p>
                )}
              </div>

              {hasModulePerm('CARE_UPDATES') && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => onSelectSection('updates')}
                  className="shrink-0"
                >
                  View Updates
                  <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {links.length > 0 && (
        <section aria-label="Dashboard Summary">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-slate-500">
            At a Glance
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <Card className="border-slate-200 bg-white shadow-xs">
              <CardContent className="p-4 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-slate-500">Latest Care Update</p>
                  <p className="mt-1 font-semibold text-navy-900 truncate">
                    {!hasModulePerm('CARE_UPDATES')
                      ? 'Not enabled'
                      : activeSummary.latestCareUpdate?.title || 'None published yet'}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {activeSummary.latestCareUpdate?.publishedAt
                      ? formatDate(activeSummary.latestCareUpdate.publishedAt)
                      : 'Approved wellbeing updates'}
                  </p>
                </div>
                <div className="rounded-xl bg-teal-50 p-2.5 text-teal-700">
                  <Sparkles className="h-5 w-5" />
                </div>
              </CardContent>
            </Card>

            <Card className="border-slate-200 bg-white shadow-xs">
              <CardContent className="p-4 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-slate-500">Upcoming Appointments</p>
                  <p className="mt-1 text-2xl font-bold text-navy-900">
                    {hasModulePerm('APPOINTMENTS') ? activeSummary.upcomingAppointmentsCount ?? 0 : '—'}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500 truncate">
                    {!hasModulePerm('APPOINTMENTS')
                      ? 'Not enabled'
                      : activeSummary.nextAppointment
                        ? `Next: ${formatDate(activeSummary.nextAppointment.startsAt)}`
                        : 'No upcoming dates shared'}
                  </p>
                </div>
                <div className="rounded-xl bg-sky-50 p-2.5 text-sky-700">
                  <CalendarClock className="h-5 w-5" />
                </div>
              </CardContent>
            </Card>

            <Card className="border-slate-200 bg-white shadow-xs">
              <CardContent className="p-4 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-slate-500">Recent Activities</p>
                  <p className="mt-1 text-2xl font-bold text-navy-900">
                    {hasModulePerm('ACTIVITIES') ? activeSummary.recentActivitiesCount ?? 0 : '—'}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500 truncate">
                    {!hasModulePerm('ACTIVITIES')
                      ? 'Not enabled'
                      : activeSummary.latestActivity?.title || 'Social & engagement updates'}
                  </p>
                </div>
                <div className="rounded-xl bg-emerald-50 p-2.5 text-emerald-700">
                  <HeartHandshake className="h-5 w-5" />
                </div>
              </CardContent>
            </Card>

            <Card className="border-slate-200 bg-white shadow-xs">
              <CardContent className="p-4 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-slate-500">Active Conversations</p>
                  <p className="mt-1 text-2xl font-bold text-navy-900">
                    {hasModulePerm('MESSAGES') ? activeSummary.conversationsCount ?? 0 : '—'}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {hasModulePerm('MESSAGES')
                      ? `${unreadCount} unread portal notification${unreadCount === 1 ? '' : 's'}`
                      : 'Not enabled'}
                  </p>
                </div>
                <div className="rounded-xl bg-cyan-50 p-2.5 text-cyan-700">
                  <MessageSquare className="h-5 w-5" />
                </div>
              </CardContent>
            </Card>

            <Card className="border-slate-200 bg-white shadow-xs">
              <CardContent className="p-4 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-slate-500">Pending Responses</p>
                  <p className="mt-1 text-2xl font-bold text-navy-900">
                    {hasModulePerm('FEEDBACK') || hasModulePerm('CONCERNS')
                      ? activeSummary.pendingResponsesCount ?? 0
                      : '—'}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {hasModulePerm('FEEDBACK') || hasModulePerm('CONCERNS')
                      ? 'Open feedback & concerns'
                      : 'Not enabled'}
                  </p>
                </div>
                <div className="rounded-xl bg-rose-50 p-2.5 text-rose-700">
                  <HelpCircle className="h-5 w-5" />
                </div>
              </CardContent>
            </Card>
          </div>
        </section>
      )}

      <section aria-label="Family Portal Sections">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
            Your Portal Sections
          </h2>
          <span className="text-xs text-slate-400">
            Only consented &amp; authorised sections can be opened
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {sectionCards.map((card) => {
            const Icon = card.icon;
            const allowed = links.length > 0 && hasModulePerm(card.perm);
            return (
              <button
                key={card.id}
                type="button"
                disabled={!allowed}
                onClick={() => onSelectSection(card.id)}
                className={`group flex flex-col justify-between rounded-2xl border p-5 text-left transition-all ${
                  allowed
                    ? 'border-slate-200 bg-white shadow-xs hover:border-teal-300 hover:shadow-md cursor-pointer'
                    : 'border-slate-200/80 bg-slate-100/70 opacity-65 cursor-not-allowed'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className={`flex h-11 w-11 items-center justify-center rounded-xl border ${card.accent}`}>
                      <Icon className="h-5 w-5" />
                    </div>
                    {!allowed && <Badge variant="neutral">Not Enabled</Badge>}
                  </div>
                  <h3 className="mt-4 font-semibold text-navy-900 group-hover:text-teal-800">
                    {card.title}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">{card.description}</p>
                </div>

                <div className="mt-4 flex items-center text-xs font-medium text-teal-700">
                  <span>{allowed ? 'Open section' : 'Requires care team consent'}</span>
                  {allowed && (
                    <ArrowRight className="ml-1 h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}

