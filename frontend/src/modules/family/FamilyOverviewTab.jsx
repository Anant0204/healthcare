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
import { Button } from '@/components/ui/button';

const RELATIONSHIP_LABELS = {
  NEXT_OF_KIN: 'Next of kin',
  SPOUSE_PARTNER: 'Spouse or partner',
  PARENT: 'Parent',
  CHILD: 'Son or daughter',
  SIBLING: 'Brother or sister',
  LEGAL_GUARDIAN: 'Legal guardian',
  LPA_ATTORNEY: 'Power of attorney',
  COURT_DEPUTY: 'Court deputy',
  OTHER_AUTHORISED: 'Authorised family contact',
};

function formatRelationship(code) {
  if (!code) return 'Family contact';
  if (RELATIONSHIP_LABELS[code]) return RELATIONSHIP_LABELS[code];
  const lower = String(code).replace(/_/g, ' ').toLowerCase();
  return lower.charAt(0).toUpperCase() + lower.slice(1);
}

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
  const relativeName = currentLink
    ? `${currentLink.serviceUser.firstName} ${currentLink.serviceUser.lastName}`
    : 'your relative';

  const visibleCards = sectionCards.filter(
    (card) => !card.perm || (links.length > 0 && hasModulePerm(card.perm))
  );

  return (
    <div className="space-y-6">
      {links.length === 0 ? (
        <Card className="border-slate-200 bg-white shadow-xs">
          <CardHeader>
            <CardTitle className="text-navy-900">Waiting for Care Team Connection</CardTitle>
            <CardDescription className="text-sm text-slate-600">
              You are signed in, and the care team has not turned on updates for your relative yet.
            </CardDescription>
          </CardHeader>
          <CardContent className="text-sm text-slate-600">
            Please speak to the care home manager if you are expecting to see updates here. You can still check your Notifications or update your Contact Details below.
          </CardContent>
        </Card>
      ) : (
        <Card className="overflow-hidden border-slate-200 bg-white shadow-xs">
          <div className="bg-gradient-to-r from-navy-900 to-teal-800 px-6 py-5 text-white">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-2 border-white/30 bg-white/15 text-lg font-bold text-white">
                  {getInitials(currentLink.serviceUser.firstName, currentLink.serviceUser.lastName)}
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-bold">{relativeName}</h2>
                    {currentLink.serviceUser.preferredName &&
                      !currentLink.serviceUser.firstName
                        .toLowerCase()
                        .includes(currentLink.serviceUser.preferredName.toLowerCase()) && (
                        <span className="text-xs text-teal-100">
                          ({currentLink.serviceUser.preferredName})
                        </span>
                      )}
                  </div>
                  <p className="text-sm text-teal-100 mt-0.5">
                    {formatRelationship(currentLink.relationshipType)}
                    {currentLink.isPrimaryNextOfKin ? ' • Main family contact' : ''}
                  </p>
                </div>
              </div>

              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 px-3.5 py-1.5 text-xs font-medium text-emerald-100 border border-emerald-300/30">
                <ShieldCheck className="h-3.5 w-3.5" />
                Connected
              </span>
            </div>
          </div>

          <CardContent className="!px-6 !pt-5 !pb-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Latest Care News
                </p>
                {!hasModulePerm('CARE_UPDATES') ? (
                  <p className="text-sm text-slate-600">
                    Care updates are not currently turned on for your account.
                  </p>
                ) : activeSummary.latestCareUpdate ? (
                  <div>
                    <p className="font-semibold text-navy-900">
                      {activeSummary.latestCareUpdate.title}
                    </p>
                    <p className="text-sm text-slate-600 line-clamp-2 mt-0.5">
                      {activeSummary.latestCareUpdate.summaryText}
                    </p>
                    <p className="text-xs text-slate-500 mt-1 flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      Shared {formatDate(activeSummary.latestCareUpdate.publishedAt)}
                    </p>
                  </div>
                ) : (
                  <p className="text-sm text-slate-600">
                    No updates yet — the care team will post news about {currentLink.serviceUser.firstName} here.
                  </p>
                )}
              </div>

              {hasModulePerm('CARE_UPDATES') && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => onSelectSection('updates')}
                  className="min-h-[44px] shrink-0"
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
        <section aria-label="At a Glance">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-slate-500">
            At a Glance
          </h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {hasModulePerm('CARE_UPDATES') && (
              <Card className="h-full border-slate-200 bg-white shadow-xs">
                <CardContent className="!p-4 flex h-full items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-slate-500">Care News</p>
                    <p className="mt-1 text-sm font-semibold text-navy-900 truncate">
                      {activeSummary.latestCareUpdate?.title || 'None yet'}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {activeSummary.latestCareUpdate?.publishedAt
                        ? formatDate(activeSummary.latestCareUpdate.publishedAt)
                        : 'Waiting for first update'}
                    </p>
                  </div>
                  <div className="rounded-xl bg-teal-50 p-2 text-teal-700 shrink-0">
                    <Sparkles className="h-4 w-4" />
                  </div>
                </CardContent>
              </Card>
            )}

            {hasModulePerm('APPOINTMENTS') && (
              <Card className="h-full border-slate-200 bg-white shadow-xs">
                <CardContent className="!p-4 flex h-full items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-slate-500">Appointments</p>
                    <p className="mt-1 text-2xl font-bold text-navy-900">
                      {activeSummary.upcomingAppointmentsCount ?? 0}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500 truncate">
                      {activeSummary.nextAppointment
                        ? `Next: ${formatDate(activeSummary.nextAppointment.startsAt)}`
                        : 'None upcoming'}
                    </p>
                  </div>
                  <div className="rounded-xl bg-sky-50 p-2 text-sky-700 shrink-0">
                    <CalendarClock className="h-4 w-4" />
                  </div>
                </CardContent>
              </Card>
            )}

            {hasModulePerm('ACTIVITIES') && (
              <Card className="h-full border-slate-200 bg-white shadow-xs">
                <CardContent className="!p-4 flex h-full items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-slate-500">Activities</p>
                    <p className="mt-1 text-2xl font-bold text-navy-900">
                      {activeSummary.recentActivitiesCount ?? 0}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500 truncate">
                      {activeSummary.latestActivity?.title || 'Social updates'}
                    </p>
                  </div>
                  <div className="rounded-xl bg-emerald-50 p-2 text-emerald-700 shrink-0">
                    <HeartHandshake className="h-4 w-4" />
                  </div>
                </CardContent>
              </Card>
            )}

            {hasModulePerm('MESSAGES') && (
              <Card className="h-full border-slate-200 bg-white shadow-xs">
                <CardContent className="!p-4 flex h-full items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-slate-500">Messages</p>
                    <p className="mt-1 text-2xl font-bold text-navy-900">
                      {activeSummary.conversationsCount ?? 0}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {unreadCount} unread alert{unreadCount === 1 ? '' : 's'}
                    </p>
                  </div>
                  <div className="rounded-xl bg-cyan-50 p-2 text-cyan-700 shrink-0">
                    <MessageSquare className="h-4 w-4" />
                  </div>
                </CardContent>
              </Card>
            )}

            {(hasModulePerm('FEEDBACK') || hasModulePerm('CONCERNS')) && (
              <Card className="h-full border-slate-200 bg-white shadow-xs">
                <CardContent className="!p-4 flex h-full items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-slate-500">Open Replies</p>
                    <p className="mt-1 text-2xl font-bold text-navy-900">
                      {activeSummary.pendingResponsesCount ?? 0}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Waiting for team reply
                    </p>
                  </div>
                  <div className="rounded-xl bg-rose-50 p-2 text-rose-700 shrink-0">
                    <HelpCircle className="h-4 w-4" />
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        </section>
      )}

      <section aria-label="Family Portal Sections">
        <div className="mb-3">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
            Your Portal Sections
          </h2>
        </div>

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          {visibleCards.map((card) => {
            const Icon = card.icon;
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => onSelectSection(card.id)}
                className="relative group flex min-h-[132px] flex-col items-center justify-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-6 text-center shadow-xs transition-all hover:-translate-y-0.5 hover:border-teal-300 hover:shadow-md cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
              >
                {card.id === 'notifications' && unreadCount > 0 && (
                  <span className="absolute right-3 top-3 rounded-full bg-rose-600 px-2 py-0.5 text-[11px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
                <div
                  className={`flex h-14 w-14 items-center justify-center rounded-full shadow-sm ring-4 ring-transparent transition-all ${card.circleClass} ${card.ringClass}`}
                >
                  <Icon className="h-7 w-7" aria-hidden="true" />
                </div>
                <span className="text-sm font-semibold text-navy-900 leading-snug">
                  {card.title}
                </span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
