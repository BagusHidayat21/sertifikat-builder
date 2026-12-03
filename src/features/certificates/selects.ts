/**
 * Column lists for certificate queries. Pure strings with no client imports, so both the browser
 * queries (queries.ts) and server-only modules (features/<x>/server.ts) can share them.
 */

export const CERT_SELECT = `
  *,
  templates (
    id,
    name,
    category,
    orientation
  ),
  members:members(
    id,
    name,
    email,
    organization,
    phone
  )
`;

export const CERT_SELECT_FULL = `
  *,
  templates (
    id,
    name,
    category,
    orientation
  ),
  members:members(*)
`;

// Columns exposed on public pages (/cek, /search, /certificate, /c). Never select all member columns here:
// members holds personal data (email, phone, address, date of birth).
export const CERT_SELECT_PUBLIC = `
  *,
  templates (
    id,
    name,
    category,
    orientation
  ),
  members:members(
    id,
    name,
    organization
  )
`;
