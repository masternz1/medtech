const deliveryMethod = document.querySelector('select[name="shipping_method_id"]');
const summary = document.querySelector('[data-checkout-totals]');
const totals = JSON.parse(summary.dataset.checkoutTotals);

function showTotal() {
    const selected = totals.find(({ id }) => String(id) === deliveryMethod.value);
    if (!selected) return;
    summary.querySelector('[data-delivery]').textContent = selected.delivery;
    summary.querySelector('[data-tax]').textContent = selected.tax;
    summary.querySelector('[data-total]').textContent = selected.total;
}

deliveryMethod.addEventListener('change', showTotal);
window.addEventListener('pageshow', showTotal);
showTotal();
