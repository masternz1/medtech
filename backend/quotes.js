const rows = document.querySelector('[data-quote-items]');
const template = document.querySelector('[data-quote-template]');

document.querySelector('[data-add-quote]')?.addEventListener('click', () => {
    if (rows.children.length >= 50) return;
    rows.append(template.content.cloneNode(true));
    rows.lastElementChild.querySelector('select').focus();
});

rows?.addEventListener('click', (event) => {
    if (event.target.matches('[data-remove-quote]') && rows.children.length > 1) {
        event.target.closest('fieldset').remove();
        rows.lastElementChild.querySelector('select').focus();
    }
});
