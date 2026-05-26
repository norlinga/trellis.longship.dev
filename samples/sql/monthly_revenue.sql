-- analytics.monthly_revenue
-- Recognized revenue per calendar month, in each invoice's settlement currency.
CREATE OR REPLACE VIEW analytics.monthly_revenue AS
SELECT
    date_trunc('month', p.captured_at AT TIME ZONE 'UTC') AS month,
    i.currency,
    SUM(p.amount_minor) AS revenue_minor
FROM billing.payments AS p
JOIN billing.invoices AS i
    ON i.id = p.invoice_id
WHERE p.status = 'captured'
  AND i.status = 'paid'
GROUP BY 1, 2
ORDER BY 1, 2;
