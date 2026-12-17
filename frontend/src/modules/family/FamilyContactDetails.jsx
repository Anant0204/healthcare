import React from 'react';
import { Phone, MapPin, MessageCircle } from 'lucide-react';

const CONTACT_METHOD_LABELS = {
  EMAIL: 'Email',
  PHONE: 'Phone call',
  SMS: 'Text message',
  POST: 'Post',
};

/**
 * Contact details a family member keeps up to date themselves (Family Portal → Contact Details),
 * shown to staff in Family Hub and on the service user's Family Portal section.
 */
export function FamilyContactDetails({ account }) {
  if (!account) return null;
  const address = [account.addressLine1, account.city, account.postcode].filter(Boolean).join(', ');
  const method = account.preferredContactMethod
    ? CONTACT_METHOD_LABELS[account.preferredContactMethod] || account.preferredContactMethod
    : null;
  const hasAny = account.phone || address || method;

  return (
    <div className="space-y-0.5 text-xs text-slate-600">
      {hasAny ? (
        <>
          {account.phone && (
            <p className="flex items-center gap-1.5">
              <Phone className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
              <a href={`tel:${account.phone}`} className="hover:underline">{account.phone}</a>
            </p>
          )}
          {address && (
            <p className="flex items-center gap-1.5 break-words">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
              <span>{address}</span>
            </p>
          )}
          {method && (
            <p className="flex items-center gap-1.5">
              <MessageCircle className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
              <span>Prefers: {method}</span>
            </p>
          )}
        </>
      ) : (
        <p className="text-slate-400">No phone or address added yet.</p>
      )}
      {account.contactUpdatedAt && (
        <p className="font-medium text-teal-700">
          Contact details updated by family on {new Date(account.contactUpdatedAt).toLocaleString()}
        </p>
      )}
    </div>
  );
}
