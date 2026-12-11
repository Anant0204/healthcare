import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Clock } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { PlaceholderBanner } from '@/components/common/PlaceholderBanner';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

export function ModulePlaceholderPage({ module }) {
  const Icon = module.icon;

  return (
    <div className="space-y-6">
      <PageHeader
        title={module.name}
        description={module.description}
        badge={<Badge variant="neutral">Phase 1 Placeholder</Badge>}
        actions={
          <Link to="/">
            <Button variant="outline" size="sm">
              <ArrowLeft className="h-4 w-4" />
              <span>Back to Dashboard</span>
            </Button>
          </Link>
        }
      />

      <PlaceholderBanner
        title={`${module.name} is scheduled for a future implementation phase`}
        message="Phase 1 establishes the application shell, navigation, and technical foundation only. Business workflows, forms, and database tables for this module will be implemented after Phase 1 approval."
      />

      <Card>
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-navy-50 text-navy-800">
              <Icon className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <CardTitle>{module.name}</CardTitle>
              <CardDescription>Module route registered in Phase 1</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-3 text-sm text-slate-600">
          <div className="flex items-center gap-2 text-xs font-medium text-teal-800">
            <Clock className="h-4 w-4" aria-hidden="true" />
            <span>Status: Awaiting future phase implementation</span>
          </div>
          <p>{module.description}</p>
        </CardContent>
      </Card>
    </div>
  );
}

