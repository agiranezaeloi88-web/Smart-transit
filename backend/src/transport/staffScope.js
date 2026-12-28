// Membership AND an application-assigned role are required. Do not trust browser
// roles, and do not treat a public directory listing as a verified agency.
export const staffScope = (agency, userParam) => `
  EXISTS (SELECT 1 FROM public.transport_agencies verified_agency
    JOIN public.agency_memberships m ON m.agency_id = verified_agency.id
    JOIN public.user_roles r ON r.user_id = m.user_id
    WHERE verified_agency.id = ${agency} AND verified_agency.status = 'verified'
      AND m.user_id = ${userParam}::uuid
      AND m.membership_role IN ('owner', 'manager', 'ticket_agent')
      AND r.role IN ('agency_owner', 'agency_staff'))`;

