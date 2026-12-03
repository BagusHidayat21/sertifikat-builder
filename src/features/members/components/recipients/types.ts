/** A recipient as the list's client islands receive it (serializable, no counts). */
export interface RecipientView {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  organization: string | null;
  job: string | null;
  dateOfBirth: string | null;
  address: string | null;
  city: string | null;
  notes: string | null;
}
