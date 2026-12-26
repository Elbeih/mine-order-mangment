-- Optional sample orders. Run after the migration, in the Supabase SQL Editor.
insert into public.orders (customer_name, customer_phone, product_name, quantity, unit_price, notes) values
  ('Mona Adel', '01012345678', 'Wireless keyboard', 2, 650, null),
  ('Karim Samir', '01198765432', 'USB-C charger', 5, 320.50, 'Deliver after 5 PM'),
  ('سارة محمود', '01234567890', 'سماعة بلوتوث', 1, 1250, null),
  ('Youssef Nabil', '01555512345', 'Laptop stand', 3, 480, 'Call before delivery'),
  ('هدى إبراهيم', '01099988877', 'ماوس لاسلكي', 4, 275, 'التغليف كهدية'),
  ('Omar Hassan', '01122233344', '27-inch monitor', 1, 7400, null);

update public.orders set status = 'processing' where product_name in ('USB-C charger', 'ماوس لاسلكي');
update public.orders set status = 'completed' where product_name = '27-inch monitor';
update public.orders set status = 'cancelled' where product_name = 'Laptop stand';
