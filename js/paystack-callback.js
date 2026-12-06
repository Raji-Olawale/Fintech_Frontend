(() => {
  const message = document.querySelector('[data-payment-message]');
  const referenceElement = document.querySelector('[data-payment-reference]');
  const params = new URLSearchParams(window.location.search);
  const reference = params.get('reference') || params.get('trxref');
  const alternateReference = params.get('reference') && params.get('trxref');

  if (!reference || (alternateReference && params.get('reference') !== params.get('trxref'))) {
    setMessage(message, 'A valid payment reference was not returned. Contact support if your account was charged.');
    window.history.replaceState(null, document.title, window.location.pathname);
    return;
  }

  referenceElement.textContent = reference;
  window.history.replaceState(null, document.title, window.location.pathname);
  request('/api/payments/verify', {
    method: 'POST',
    body: JSON.stringify({ reference })
  }).then((result) => {
    setMessage(message, result.message || 'Your deposit was verified successfully.', true);
  }).catch((error) => {
    handleProtectedError(error, message);
  });
})();
