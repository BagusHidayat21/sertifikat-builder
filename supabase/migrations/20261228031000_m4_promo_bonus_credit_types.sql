-- M4: Allow promo_codes to grant bonus/double credits in addition to price discounts.
-- Supported discount_type values:
--   - percent: cuts top-up price by N% (1..100)
--   - fixed_minor: cuts top-up price by fixed minor units (requires currency)
--   - bonus_percent: adds N% extra credits on top of paid subtotal (1..500; 100 = 2x credits)
--   - bonus_fixed_minor: adds fixed extra credits in minor units (requires currency)

alter table public.promo_codes drop constraint if exists promo_codes_discount_type_check;
alter table public.promo_codes
  add constraint promo_codes_discount_type_check
  check (discount_type in ('percent', 'fixed_minor', 'bonus_percent', 'bonus_fixed_minor'));

alter table public.promo_codes drop constraint if exists promo_codes_percent_range;
alter table public.promo_codes
  add constraint promo_codes_percent_range
  check (
    (discount_type <> 'percent' or discount_value <= 100)
    and (discount_type <> 'bonus_percent' or discount_value <= 500)
  );

alter table public.promo_codes drop constraint if exists promo_codes_fixed_currency;
alter table public.promo_codes
  add constraint promo_codes_fixed_currency
  check (
    discount_type not in ('fixed_minor', 'bonus_fixed_minor')
    or currency is not null
  );
