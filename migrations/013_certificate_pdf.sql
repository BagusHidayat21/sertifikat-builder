-- ============================================================
-- MIGRATION 013: Vector PDF certificates
-- ============================================================
-- Templates with `layout_config.pdfBackground` (a vector PDF of the design) also produce a sharp
-- PDF at generation time. It is stored in the `certificates` bucket and linked here; the
-- "Download PDF" buttons use it instead of wrapping the PNG in a PDF.
-- The `templates` bucket must accept the background PDFs, the `certificates` bucket the output.
-- Idempotent.
-- ============================================================

alter table public.certificates add column if not exists pdf_url text;

update storage.buckets
   set allowed_mime_types = array['image/png','image/jpeg','image/webp','application/pdf']
 where id in ('templates', 'certificates');

-- ROLLBACK
-- update storage.buckets set allowed_mime_types = array['image/png','image/jpeg','image/webp']
--  where id in ('templates', 'certificates');
-- alter table public.certificates drop column if exists pdf_url;
